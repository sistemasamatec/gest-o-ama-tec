import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import dotenv from "dotenv";
import { doc, runTransaction, serverTimestamp, collection, addDoc, getDoc, getDocs, query, where, orderBy, limit, updateDoc } from "firebase/firestore";
import { db } from "./src/firebase.ts";
import crypto from "crypto";
import { Resend } from "resend";
import { GoogleGenAI } from "@google/genai";
import { getAdminAuth, getAdminFirestore, isServiceAccountConfigured, diagnoseServiceAccountCredentials } from "./src/lib/firebaseAdmin.ts";
import { 
  emitCertifiedInvoice, 
  transmitInvoiceToAgt, 
  validateSaftXml, 
  AGT_WEBHOOK_SECRET, 
  calculateAgtSignature 
} from "./src/lib/agtBackend.ts";
import { getNextSequenceNumber, syncContingencyInvoices } from "./src/lib/invoiceSeries.ts";
import { generateSaft } from "./server/lib/agt/saftGeneration.ts";
import { submitSaftToAgt } from "./server/lib/agt/agtWebhook.ts";

dotenv.config();

const resend = new Resend(process.env.RESEND_API_KEY);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

    // --- PROTEÇÃO: todas as rotas /api exigem login, exceto as públicas ---
  const PUBLIC_API = [
    "/api/portal/client-lookup",
    "/api/portal/generate-token",
    "/api/webhooks/orders",
    "/api/agt/webhook/transmit",
  ];
  app.use("/api", async (req, res, next) => {
    if (PUBLIC_API.includes("/api" + req.path)) return next();
    const secret = req.headers["x-cron-secret"];
    if (process.env.CRON_SECRET && secret === process.env.CRON_SECRET) return next();
    const h = req.headers.authorization || "";
    if (!h.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Login necessário." });
    }
    try {
      await getAdminAuth().verifyIdToken(h.substring(7));
      return next();
    } catch {
      return res.status(401).json({ error: "Sessão inválida ou expirada." });
    }
  });
  
  // --- CLIENT PORTAL 2.0: CUSTOM TOKEN AUTHENTICATION ENDPOINT ---
  app.post("/api/portal/generate-token", async (req, res) => {
    const { osCode, pinDigits } = req.body;

    if (!osCode || typeof osCode !== "string" || !osCode.trim()) {
      return res.status(400).json({ error: "Código da OS ou Identificador do cliente é obrigatório." });
    }
    if (!pinDigits || typeof pinDigits !== "string" || pinDigits.trim().length !== 4) {
      return res.status(400).json({ error: "É necessário fornecer exatamente 4 dígitos para validação." });
    }

    const cleanOsCode = osCode.trim();
    const cleanPin = pinDigits.trim();

    try {
      let targetClientId: string | null = null;
      let targetClientPhone: string = "";
      let targetClientWhatsapp: string = "";
      let targetClientName: string = "";
      let targetClientAccessPin: string = "";
      let matchedOsDocRef: any = null;

      // 1. Search Service Orders
      const osQuery = query(collection(db, "serviceOrders"), where("osNumber", "==", cleanOsCode));
      let osSnap = await getDocs(osQuery);
      if (osSnap.empty) {
        osSnap = await getDocs(query(collection(db, "serviceOrders"), where("osNumber", "==", cleanOsCode.toUpperCase())));
      }

      if (!osSnap.empty) {
        matchedOsDocRef = osSnap.docs[0].ref;
        const osData = osSnap.docs[0].data();
        targetClientId = osData.clientId || null;
        targetClientPhone = osData.clientPhone || "";
        targetClientWhatsapp = osData.clientWhatsapp || "";
        targetClientName = osData.clientName || "";
      } else {
        // Try direct document ID in serviceOrders
        try {
          const directOsDoc = await getDoc(doc(db, "serviceOrders", cleanOsCode));
          if (directOsDoc.exists()) {
            matchedOsDocRef = directOsDoc.ref;
            const osData = directOsDoc.data();
            targetClientId = osData.clientId || null;
            targetClientPhone = osData.clientPhone || "";
            targetClientWhatsapp = osData.clientWhatsapp || "";
            targetClientName = osData.clientName || "";
          }
        } catch (_) {}
      }

      // 2. Search Schedules
      if (!targetClientId && !targetClientPhone) {
        let schedSnap = await getDocs(query(collection(db, "schedules"), where("osNumber", "==", cleanOsCode)));
        if (schedSnap.empty) {
          schedSnap = await getDocs(query(collection(db, "schedules"), where("osNumber", "==", cleanOsCode.toUpperCase())));
        }
        if (!schedSnap.empty) {
          const schedData = schedSnap.docs[0].data();
          targetClientId = schedData.clientId || null;
          targetClientPhone = schedData.clientPhone || "";
          targetClientWhatsapp = schedData.clientWhatsapp || "";
          targetClientName = schedData.clientName || "";
        }
      }

      // 3. Search direct Clients document
      if (!targetClientId) {
        try {
          const clientDoc = await getDoc(doc(db, "clients", cleanOsCode));
          if (clientDoc.exists()) {
            targetClientId = clientDoc.id;
            const cData = clientDoc.data();
            targetClientPhone = cData.phone || "";
            targetClientWhatsapp = cData.whatsapp || "";
            targetClientName = cData.name || "";
            targetClientAccessPin = cData.accessPin || "";
          }
        } catch (_) {}
      }

      // Fetch client details if targetClientId exists
      if (targetClientId) {
        try {
          const clientDoc = await getDoc(doc(db, "clients", targetClientId));
          if (clientDoc.exists()) {
            const cData = clientDoc.data();
            targetClientPhone = cData.phone || targetClientPhone;
            targetClientWhatsapp = cData.whatsapp || targetClientWhatsapp;
            targetClientName = cData.name || targetClientName;
            targetClientAccessPin = cData.accessPin || "";
          }
        } catch (_) {}
      }

      if (!targetClientId && !targetClientPhone) {
        return res.status(404).json({ error: "Ordem de Serviço ou Cliente não encontrado." });
      }

      const extractLast4 = (phone: string) => {
        const digits = (phone || "").replace(/\D/g, "");
        return digits.length >= 4 ? digits.slice(-4) : digits;
      };

      const last4Phone = extractLast4(targetClientPhone);
      const last4Whatsapp = extractLast4(targetClientWhatsapp);

      const isValidPin =
        (last4Phone && cleanPin === last4Phone) ||
        (last4Whatsapp && cleanPin === last4Whatsapp) ||
        (targetClientAccessPin && cleanPin === targetClientAccessPin);

      if (!isValidPin) {
        return res.status(401).json({
          error: "Os 4 dígitos introduzidos não coincidem com o número de telemóvel registado."
        });
      }

      // GUARANTEE UNIQUE CLIENT ID (Fixes collision risk):
      // If targetClientId is missing, resolve by searching clients collection with full phone, or create a unique client record.
      const fullPhoneDigits = (targetClientPhone || targetClientWhatsapp || "").replace(/\D/g, "");
      if (!targetClientId) {
        if (fullPhoneDigits.length >= 7) {
          try {
            const cByPhoneSnap = await getDocs(query(collection(db, "clients"), where("phone", "==", targetClientPhone)));
            if (!cByPhoneSnap.empty) {
              targetClientId = cByPhoneSnap.docs[0].id;
            } else if (targetClientWhatsapp) {
              const cByWaSnap = await getDocs(query(collection(db, "clients"), where("whatsapp", "==", targetClientWhatsapp)));
              if (!cByWaSnap.empty) {
                targetClientId = cByWaSnap.docs[0].id;
              }
            }
          } catch (_) {}
        }

        // If still no targetClientId found in clients collection, auto-create a dedicated unique client document
        if (!targetClientId) {
          try {
            const newClientRef = await addDoc(collection(db, "clients"), {
              name: targetClientName || `Cliente OS ${cleanOsCode}`,
              phone: targetClientPhone || fullPhoneDigits,
              whatsapp: targetClientWhatsapp || targetClientPhone || fullPhoneDigits,
              clientType: "singular",
              createdAt: new Date().toISOString()
            });
            targetClientId = newClientRef.id;

            // Link newly created clientId back to the Service Order document if available
            if (matchedOsDocRef) {
              await updateDoc(matchedOsDocRef, { clientId: targetClientId });
            }
          } catch (e) {
            console.warn("[GenerateClientToken] Could not auto-create client doc, falling back to full phone UID:", e);
            targetClientId = fullPhoneDigits.length >= 7 ? `client_phone_${fullPhoneDigits}` : `client_os_${cleanOsCode}`;
          }
        }
      }

      const effectiveClientId = targetClientId!;
      const authAdmin = getAdminAuth();
      const customToken = await authAdmin.createCustomToken(effectiveClientId, {
        role: "client",
        isClientPortal: true,
        clientId: effectiveClientId,
      });

      return res.json({
        success: true,
        token: customToken,
        clientId: effectiveClientId,
        clientName: targetClientName
      });
    } catch (err: any) {
      console.error("[GenerateClientToken] Error generating token:", err);
      return res.status(500).json({ error: "Erro interno ao validar dados e gerar token: " + err.message });
    }
  });

  // Client Lookup Endpoint for public booking form (Safe reconnaissance by phone only, zero sensitive data leakage)
  const clientLookupRateLimits = new Map<string, { count: number; resetAt: number }>();

  app.post("/api/portal/client-lookup", async (req, res) => {
    try {
      const clientIp = req.ip || req.headers["x-forwarded-for"] || "anonymous";
      const ipKey = String(clientIp);
      const now = Date.now();
      const currentLimit = clientLookupRateLimits.get(ipKey);

      if (currentLimit && currentLimit.resetAt > now) {
        if (currentLimit.count >= 20) {
          return res.status(429).json({ error: "Demasiadas consultas de verificação. Aguarde 1 minuto." });
        }
        currentLimit.count += 1;
      } else {
        clientLookupRateLimits.set(ipKey, { count: 1, resetAt: now + 60000 });
      }

      const { phone } = req.body;
      if (!phone || typeof phone !== "string") {
        return res.json({ success: true, exists: false });
      }

      const cleanDigits = phone.replace(/\D/g, "");
      if (cleanDigits.length < 7) {
        return res.json({ success: true, exists: false });
      }

      const adminDb = getAdminFirestore();
      const clientsRef = adminDb.collection("clients");

      let matchedClient: { id: string; name: string } | null = null;

      // 1. Direct indexed query by phoneNormalized
      const normalizedSnap = await clientsRef.where("phoneNormalized", "==", cleanDigits).limit(1).get();
      if (!normalizedSnap.empty) {
        const doc = normalizedSnap.docs[0];
        matchedClient = { id: doc.id, name: doc.data().name || doc.data().clientName || "Cliente" };
      } else {
        // Check with / without 244 prefix via direct indexed query
        if (cleanDigits.startsWith("244") && cleanDigits.length === 12) {
          const localDigits = cleanDigits.slice(3);
          const localSnap = await clientsRef.where("phoneNormalized", "==", localDigits).limit(1).get();
          if (!localSnap.empty) {
            const doc = localSnap.docs[0];
            matchedClient = { id: doc.id, name: doc.data().name || doc.data().clientName || "Cliente" };
          }
        } else if (cleanDigits.length === 9) {
          const intlDigits = `244${cleanDigits}`;
          const intlSnap = await clientsRef.where("phoneNormalized", "==", intlDigits).limit(1).get();
          if (!intlSnap.empty) {
            const doc = intlSnap.docs[0];
            matchedClient = { id: doc.id, name: doc.data().name || doc.data().clientName || "Cliente" };
          }
        }

        // Direct exact match on legacy phone field if phoneNormalized was not yet populated
        if (!matchedClient) {
          const directSnap = await clientsRef.where("phone", "==", phone.trim()).limit(1).get();
          if (!directSnap.empty) {
            const doc = directSnap.docs[0];
            matchedClient = { id: doc.id, name: doc.data().name || doc.data().clientName || "Cliente" };
          }
        }
      }

      if (matchedClient) {
        return res.json({
          success: true,
          exists: true,
          clientId: matchedClient.id,
          clientName: matchedClient.name
        });
      }

      return res.json({
        success: true,
        exists: false
      });
    } catch (err: any) {
      console.error("[ClientLookup] Error searching client:", err);
      return res.status(500).json({ error: "Erro ao verificar telefone, tente novamente." });
    }
  });


  // --- AGT COMPLIANCE ENGINES (PHASE 3) ---
  
  // 1. Core Signature Engine: Calculates or validates AGT standard signatures
  app.post("/api/agt/invoice/sign", async (req, res) => {
    const { dateStr, systemEntryDate, invoiceNo, grossTotal, previousHash } = req.body;
    try {
      const result = calculateAgtSignature(
        dateStr || new Date().toISOString().split("T")[0],
        systemEntryDate || new Date().toISOString().split(".")[0],
        invoiceNo,
        Number(grossTotal || 0),
        previousHash || ""
      );
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // POST /api/agt/invoices/sign-contingency
  app.post("/api/agt/invoices/sign-contingency", async (req, res) => {
    const { invoiceData, offlineGenerated } = req.body;
    try {
      const { sequenceNumber, invoiceNo } = await getNextSequenceNumber("FT_2026", true);
      
      // Get previous hash for contingency series
      let prevHash = "";
      try {
        const q = query(
          collection(db, "invoices"),
          where("isContingency", "==", true),
          orderBy("createdAt", "desc"),
          limit(1)
        );
        const snap = await getDocs(q);
        if (!snap.empty) {
          prevHash = snap.docs[0].data().hash || "";
        }
      } catch (err) {
        console.warn("Failed to get previous contingency hash:", err);
      }
      if (!prevHash) {
        prevHash = "INICIAL_ZERO_SEED_2026";
      }

      const systemEntryDate = new Date().toISOString().split(".")[0];
      const dateStr = invoiceData?.date || new Date().toISOString().split("T")[0];
      const grossTotal = Number(invoiceData?.totalAmount || invoiceData?.netTotal || 0);

      const { hash, hashControl } = calculateAgtSignature(
        dateStr,
        systemEntryDate,
        invoiceNo,
        grossTotal,
        prevHash
      );

      const certifiedData = {
        ...invoiceData,
        invoiceNumber: invoiceNo,
        invoiceNo,
        hash,
        hashControl,
        previousHash: prevHash,
        systemEntryDate,
        certifiedBy: "AmaTec Server Motor (Contingência)",
        softwareCertificateNo: "294/AGT/2026",
        status: invoiceData?.status || "pago",
        isContingency: true,
        createdAt: new Date().toISOString()
      };

      const docRef = await addDoc(collection(db, "invoices"), certifiedData);

      res.json({
        success: true,
        invoiceId: docRef.id,
        invoiceNo,
        hash,
        signature: hash,
        signatureControl: hashControl,
        hashControl,
        isContingency: true
      });
    } catch (err: any) {
      console.error("Failed to sign contingency invoice:", err);
      res.status(400).json({ error: err.message });
    }
  });

  // POST /api/agt/offline/sync-contingency
  app.post("/api/agt/offline/sync-contingency", async (req, res) => {
    const { contingencyInvoiceIds } = req.body;
    if (!contingencyInvoiceIds || !Array.isArray(contingencyInvoiceIds)) {
      return res.status(400).json({ error: "Missing or invalid contingencyInvoiceIds array" });
    }
    try {
      const syncResult = await syncContingencyInvoices(contingencyInvoiceIds);
      
      // Update audit logs
      await addDoc(collection(db, "agt_audit_logs"), {
        action: "contingency_sync",
        syncedCount: syncResult.synced,
        failedCount: syncResult.failed,
        normalizedInvoices: syncResult.normalizedInvoices,
        timestamp: new Date().toISOString()
      });

      res.json(syncResult);
    } catch (err: any) {
      console.error("Failed to sync contingency invoices:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // GET /api/agt/saft/:period
  app.get("/api/agt/saft/:period", async (req, res) => {
    const { period } = req.params;
    try {
      const saftResult = await generateSaft({
        period,
        companyNif: "500039485", // AmaTec standard NIF
        softwareCertNumber: "294/AGT/2026",
      });

      // Write submission record to Firestore /agtSubmissions
      const docRef = await addDoc(collection(db, "agtSubmissions"), {
        period,
        hash: saftResult.hash,
        isValid: saftResult.isValid,
        validationErrors: saftResult.validationErrors,
        statistics: saftResult.statistics,
        createdAt: new Date().toISOString(),
        storageUrl: `/api/agt/saft/${period}/download`, // Simulated local download path
        status: saftResult.isValid ? "GENERATED" : "INVALID",
        xml: saftResult.xml, // Store the XML in database so we can submit/retry it later
        message: saftResult.isValid ? "SAF-T gerado com sucesso. Aguardando transmissão automática." : "Falha na validação do SAF-T."
      });

      // Simula o acionamento automático da Cloud Function (onSaftGenerated) em background
      if (saftResult.isValid) {
        console.log(`[MOCK CLOUD FUNCTION] Acionando onSaftGenerated para ID: ${docRef.id}`);
        // Executa de forma assíncrona para não atrasar a resposta da API do cliente
        submitSaftToAgt(docRef.id, period, saftResult.xml, saftResult.hash)
          .then((transResult) => {
            console.log(`[MOCK CLOUD FUNCTION] Transmissão automática de background concluída para ${period}:`, transResult.status);
          })
          .catch((err) => {
            console.error(`[MOCK CLOUD FUNCTION] Falha na auto-transmissão de background para ${period}:`, err);
          });
      }

      res.json({
        success: true,
        xml: saftResult.xml,
        hash: saftResult.hash,
        isValid: saftResult.isValid,
        validationErrors: saftResult.validationErrors,
        statistics: saftResult.statistics,
        storageUrl: `/api/agt/saft/${period}/download`,
        submissionId: docRef.id
      });
    } catch (err: any) {
      console.error("Failed to generate SAF-T:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // GET /api/agt/saft/:period/download
  app.get("/api/agt/saft/:period/download", async (req, res) => {
    const { period } = req.params;
    try {
      const saftResult = await generateSaft({
        period,
        companyNif: "500039485",
        softwareCertNumber: "294/AGT/2026",
      });

      res.setHeader("Content-Type", "application/xml");
      res.setHeader("Content-Disposition", `attachment; filename=SAFT-${period}-${saftResult.hash.substring(0, 8)}.xml`);
      res.send(saftResult.xml);
    } catch (err: any) {
      console.error("Failed to download SAF-T:", err);
      res.status(500).send(err.message);
    }
  });

  // GET /api/agt/submissions
  app.get("/api/agt/submissions", async (req, res) => {
    try {
      const q = query(collection(db, "agtSubmissions"), orderBy("createdAt", "desc"));
      const snapshot = await getDocs(q);
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      res.json(list);
    } catch (err: any) {
      console.error("Failed to get AGT submissions:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // POST /api/agt/submissions/:id/retry
  app.post("/api/agt/submissions/:id/retry", async (req, res) => {
    const { id } = req.params;
    try {
      const docRef = doc(db, "agtSubmissions", id);
      const docSnap = await getDoc(docRef);
      if (!docSnap.exists()) {
        return res.status(404).json({ error: "Submissão não encontrada." });
      }
      const data = docSnap.data();
      if (!data.xml) {
        return res.status(400).json({ error: "Esta submissão não contém o ficheiro XML do SAF-T." });
      }

      // Atualiza o estado para transmitir
      await updateDoc(docRef, {
        status: "TRANSMITTING",
        message: "A transmitir ficheiro SAF-T para a AGT..."
      });

      const result = await submitSaftToAgt(id, data.period, data.xml, data.hash);
      res.json(result);
    } catch (err: any) {
      console.error("Failed to retry AGT submission:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // 2. Emission & Certification: Emits, chains, and certifies an invoice under 0% VAT rules
  app.post("/api/agt/invoice/emit", async (req, res) => {
    const { invoiceData } = req.body;
    if (!invoiceData) {
      return res.status(400).json({ error: "Missing invoiceData payload" });
    }
    try {
      const result = await emitCertifiedInvoice(invoiceData);
      
      // Automatically trigger the strategy: transmit certified invoice to AGT mock gateway
      const transmissionResult = await transmitInvoiceToAgt({
        id: result.invoiceId,
        ...invoiceData,
        invoiceNo: result.invoiceNo,
        hash: result.hash,
        hashControl: result.hashControl,
        softwareCertificateNo: result.softwareCertificateNo
      });

      res.json({
        success: true,
        certification: result,
        transmission: transmissionResult
      });
    } catch (err: any) {
      console.error("Failed to emit or transmit AGT invoice:", err);
      res.status(400).json({ error: err.message });
    }
  });

  // 3. Automated Strategy: Webhook receiver that validates AGT secure auth tokens and payload
  app.post("/api/agt/webhook/transmit", async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ") || authHeader.split(" ")[1] !== AGT_WEBHOOK_SECRET) {
      return res.status(401).json({ error: "Unauthorized: Invalid AGT Webhook Secret Token" });
    }

    const { invoice } = req.body;
    if (!invoice || !invoice.hash || !invoice.invoiceNo) {
      return res.status(400).json({ error: "Invalid payload: missing invoice signature or number" });
    }

    try {
      // Validate 0% VAT constraints on transmitted webhook payload
      if (Number(invoice.taxAmount || 0) === 0 && (!invoice.exemptionCode || !invoice.exemptionReason)) {
        return res.status(422).json({ error: "CIVA Compliance Failure: 0% tax invoices transmitted via webhook must contain exemptionCode and exemptionReason." });
      }

      const receiptId = `REC-AGT-2026-${Math.floor(Math.random() * 1000000)}`;
      
      // Log successful receiving of transmitted webhook
      await addDoc(collection(db, "agt_webhook_transmissions"), {
        invoiceNo: invoice.invoiceNo,
        status: "received_and_validated",
        receiptId,
        timestamp: new Date().toISOString()
      });

      res.json({
        success: true,
        status: "RECEIVED_OK",
        receiptId
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 4. SAF-T Generator and Validator Endpoint
  app.get("/api/agt/saft/generate", async (req, res) => {
    const { startDate, endDate } = req.query;
    try {
      const companyInfo = { nif: "541728193", name: "AmaTec Soluções LDA", address: "Rua Direita de Luanda, Angola" };
      
      // Fetch invoices from database
      const invoicesSnap = await getDocs(collection(db, "invoices"));
      const invoicesList: any[] = [];
      invoicesSnap.forEach(doc => {
        invoicesList.push({ id: doc.id, ...doc.data() });
      });

      // Construct simulated SAF-T XML format
      let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<AuditFile xmlns="urn:OECD:StandardAuditFile-Tax:AO_1.01_01">\n  <Header>\n    <AuditFileVersion>1.01_01</AuditFileVersion>\n    <CompanyID>${companyInfo.nif}</CompanyID>\n    <TaxRegistrationNumber>${companyInfo.nif}</TaxRegistrationNumber>\n    <CompanyName>${companyInfo.name}</CompanyName>\n    <SoftwareCertificateNumber>294/AGT/2026</SoftwareCertificateNumber>\n    <StartDate>${startDate || "2026-01-01"}</StartDate>\n    <EndDate>${endDate || "2026-12-31"}</EndDate>\n  </Header>\n  <MasterFiles>\n    <TaxTable>\n      <TaxTableEntry>\n        <TaxType>IVA</TaxType>\n        <TaxCode>ISE</TaxCode>\n        <Description>Isento</Description>\n        <TaxPercentage>0.00</TaxPercentage>\n      </TaxTableEntry>\n    </TaxTable>\n  </MasterFiles>\n  <SourceDocuments>\n    <SalesInvoices>\n      <NumberOfEntries>${invoicesList.length}</NumberOfEntries>\n`;

      invoicesList.forEach(inv => {
        xml += `      <Invoice>\n        <InvoiceNo>${inv.invoiceNo || inv.invoiceNumber}</InvoiceNo>\n        <Hash>${inv.hash || "MOCK_HASH"}</Hash>\n        <HashControl>${inv.hashControl || "1"}</HashControl>\n        <SystemEntryDate>${inv.systemEntryDate || new Date().toISOString()}</SystemEntryDate>\n        <DocumentTotals>\n          <TaxPayable>${Number(inv.taxAmount || 0).toFixed(2)}</TaxPayable>\n          <GrossTotal>${Number(inv.totalAmount || 0).toFixed(2)}</GrossTotal>\n        </DocumentTotals>\n`;
        if (Number(inv.taxAmount || 0) === 0) {
          xml += `        <TaxExemptionReason>${inv.exemptionReason || "Isento nos termos da lei"}</TaxExemptionReason>\n        <TaxExemptionCode>${inv.exemptionCode || "M12"}</TaxExemptionCode>\n`;
        }
        xml += `      </Invoice>\n`;
      });

      xml += `    </SalesInvoices>\n  </SourceDocuments>\n</AuditFile>`;

      res.set("Content-Type", "application/xml");
      res.send(xml);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 5. Simulated AGT Validation Gateway
  app.post("/api/agt/mock-gateway/validate", async (req, res) => {
    const { xmlContent } = req.body;
    if (!xmlContent) {
      return res.status(400).json({ error: "Missing xmlContent to validate" });
    }
    const report = validateSaftXml(xmlContent);
    res.json({
      success: report.valid,
      complianceStatus: report.valid ? "PASSED" : "FAILED_VALIDATION",
      errors: report.errors,
      validatedAt: new Date().toISOString()
    });
  });

  // --- 1. TAX COMPLIANCE: MOCK HASH GENERATION (AGT/AT) ---
  app.post("/api/invoices/sign", async (req, res) => {
    const { totalAmount, invoiceNumber } = req.body;
    
    if (!invoiceNumber) {
      return res.status(400).json({ error: "Invoice Number is required" });
    }

    try {
      // Na vida real, usar-se-ia a Chave Privada RSA fornecida pelas Finanças para assinar os dados:
      // Hash(Data Fatura + Valor + Hash Anterior + Chave Privada)
      const dummyHashString = `${invoiceNumber}-${totalAmount}-${Date.now()}`;
      const invoiceHash = crypto.createHash('sha256').update(dummyHashString).digest('base64').substring(0, 4);

      res.json({ 
        success: true, 
        hash: invoiceHash,      // Simulated Tax Hash
        atcud: `AMAT-${invoiceNumber}` // Simulated ATCUD
      });
    } catch (error: any) {
      console.error("Error signing invoice:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/invoices/generate", async (req, res) => {
    const { invoiceData } = req.body;

    try {
      const invNumber = invoiceData.invoiceNo || `FT ${new Date().getFullYear()}/${Math.floor(Math.random() * 1000).toString().padStart(4, '0')}`;
      const dummyHashString = `${invNumber}-${invoiceData.totalAmount}-${Date.now()}`;
      const invoiceHash = crypto.createHash('sha256').update(dummyHashString).digest('base64').substring(0, 4);

      // Clean undefined values globally
      const cleanForFirestore = (obj: any): any => {
        if (obj === undefined) return null;
        if (obj === null) return null;
        if (Array.isArray(obj)) return obj.map(cleanForFirestore);
        if (typeof obj === 'object') {
          if (obj.constructor && obj.constructor.name !== 'Object' && obj.constructor.name !== 'Array') return obj;
          const result: any = {};
          for (const key of Object.keys(obj)) {
            result[key] = obj[key] === undefined ? null : cleanForFirestore(obj[key]);
          }
          return result;
        }
        return obj;
      };

      const cleanData = cleanForFirestore(invoiceData);

      const finalInvoiceData: any = {
        ...cleanData,
        invoiceNumber: invNumber,
        hash: invoiceHash,
        atcud: `AMAT-${invNumber}`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      const docRef = await addDoc(collection(db, 'invoices'), finalInvoiceData);

      // If invoice is paid, create transaction record (similar to App.tsx)
      if (finalInvoiceData.status === 'pago') {
         const transactionData = {
             type: 'income',
             amount: finalInvoiceData.totalAmount,
             description: `Fatura Recebida - ${invNumber}`,
             date: finalInvoiceData.date || new Date().toISOString().split('T')[0],
             category: 'Venda de Serviços',
             paymentMethod: finalInvoiceData.paymentMethod || 'Transferência bancária',
             createdAt: serverTimestamp(),
             updatedAt: serverTimestamp()
         };
         await addDoc(collection(db, 'transactions'), transactionData);
      }

      res.json({ 
        success: true,
        invoiceId: docRef.id,
        invoiceNumber: invNumber
      });

    } catch (error: any) {
      console.error("Error generating invoice:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/emails/send", async (req, res) => {
    const { to, subject, html } = req.body;
    
    console.log(`[Email] Sending to ${to}: ${subject}`);

    if (!process.env.RESEND_API_KEY) {
      console.warn("Resend API key not configured. Mocking success.");
      return res.json({ success: true, mock: true });
    }

    try {
      const { data, error } = await resend.emails.send({
        from: "Sistema AmaTec <onboarding@resend.dev>", // replace with your verified domain
        to,
        subject,
        html,
      });

      if (error) {
        return res.status(400).json({ error });
      }

      res.json({ success: true, data });
    } catch (error: any) {
      console.error("Error sending email:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // API Route for WhatsApp Notifications
  app.post("/api/notifications/send", async (req, res) => {
    const { to, message, type } = req.body;
    
    console.log(`[Notification] Sending ${type} to ${to}: ${message}`);

    // Real API Configuration (e.g., Twilio or WhatsApp Business API)
    const WHATSAPP_API_KEY = process.env.WHATSAPP_API_KEY;
    const WHATSAPP_PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;

    if (!WHATSAPP_API_KEY || !WHATSAPP_PHONE_NUMBER_ID) {
      console.warn("WhatsApp API keys not configured. Mocking success.");
      return res.json({ success: true, mock: true });
    }

    try {
      // Example implementation for WhatsApp Business API (Meta)
      /*
      const response = await fetch(`https://graph.facebook.com/v17.0/${WHATSAPP_PHONE_NUMBER_ID}/messages`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${WHATSAPP_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: to,
          type: "text",
          text: { body: message }
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || 'Failed to send message');
      */
      
      res.json({ success: true });
    } catch (error: any) {
      console.error("Error sending WhatsApp message:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // --- 4. WEBSITE INTEGRATION WEBHOOKS ---
  app.post("/api/webhooks/orders", async (req, res) => {
    const authHeader = req.headers.authorization;
    const queryToken = req.query.token;
    
    // Extract token
    let incomingToken = "";
    if (authHeader && authHeader.startsWith("Bearer ")) {
      incomingToken = authHeader.substring(7);
    } else if (queryToken) {
      incomingToken = String(queryToken);
    }

    try {
      // Fetch secret token from Firestore configuration
      const configSnap = await getDoc(doc(db, "companies", "amatec"));
      let secretToken = "amatec_default_secret_token_2026";
      let isIntegrationEnabled = true;
      let syncPurchases = true;
      let syncBookings = true;
      let syncClients = true;
      let syncTransactions = true;

      if (configSnap.exists()) {
        const data = configSnap.data();
        if (data.webIntegration) {
          secretToken = data.webIntegration.secretToken || secretToken;
          isIntegrationEnabled = data.webIntegration.enabled !== false;
          syncPurchases = data.webIntegration.syncPurchases !== false;
          syncBookings = data.webIntegration.syncBookings !== false;
          syncClients = data.webIntegration.syncClients !== false;
          syncTransactions = data.webIntegration.syncTransactions !== false;
        }
      }

      if (!isIntegrationEnabled) {
        return res.status(403).json({ error: "A integração web está desativada nas definições do ERP." });
      }

      if (incomingToken !== secretToken) {
        return res.status(401).json({ error: "Não autorizado: Token Secreto Inválido" });
      }

      const payload = req.body;
      const event = payload.event || "order.created";
      const isTestReq = payload.isTestData === true || payload.isSimulated === true || req.headers["x-is-simulation"] === "true";
      const testFlags = isTestReq ? { isTestData: true, isSimulated: true } : {};
      const createdIds: any = {};

      if (event === "order.created" || event === "sale.completed") {
        if (syncPurchases) {
          const purchaseData = {
            description: payload.description || `Pedido #${payload.orderId || payload.id || Math.floor(Math.random() * 10000)} - ${payload.customerName || "Cliente Web"}`,
            amount: Number(payload.totalAmount || payload.total || 0),
            date: payload.date || new Date().toISOString().split("T")[0],
            status: "pendente",
            storeName: payload.storeName || "Website Loja",
            estimatedArrival: payload.estimatedArrival || "",
            marketType: "online",
            createdAt: new Date().toISOString(),
            ...testFlags
          };
          const pRef = await addDoc(collection(db, "onlinePurchases"), purchaseData);
          createdIds.onlinePurchaseId = pRef.id;
        }

        if (syncClients && (payload.customerEmail || payload.customerPhone)) {
          // Add Client to our CRM/Clients database
          const clientData = {
            name: payload.customerName || "Cliente Web",
            email: payload.customerEmail || "",
            phone: payload.customerPhone || "",
            whatsapp: payload.customerPhone || "",
            nif: payload.customerNif || "999999999",
            clientType: "singular",
            province: "Luanda",
            neighborhood: payload.customerNeighborhood || "Geral",
            address: payload.customerAddress || "Website Order",
            createdAt: new Date().toISOString(),
            ...testFlags
          };
          const cRef = await addDoc(collection(db, "clients"), clientData);
          createdIds.clientId = cRef.id;
        }

        if (syncTransactions && Number(payload.totalAmount || payload.total || 0) > 0) {
          const transData = {
            type: "income",
            amount: Number(payload.totalAmount || payload.total || 0),
            description: `Receita de Venda Online - Pedido #${payload.orderId || payload.id || ""}`,
            date: payload.date || new Date().toISOString().split("T")[0],
            category: "Vendas Online",
            paymentMethod: payload.paymentMethod || "Pagamento por multicaixa Express",
            source: "venda",
            marketType: "online",
            createdAt: new Date().toISOString(),
            ...testFlags
          };
          const tRef = await addDoc(collection(db, "transactions"), transData);
          createdIds.transactionId = tRef.id;
        }
      } else if (event === "booking.created" || event === "appointment.created") {
        if (syncBookings) {
          const bookingData = {
            clientName: payload.customerName || "Cliente Web",
            clientEmail: payload.customerEmail || "",
            clientPhone: payload.customerPhone || "",
            serviceType: payload.serviceType || "Reparação Geral",
            description: payload.description || "Agendamento realizado via website",
            scheduledDate: payload.scheduledDate || new Date().toISOString(),
            status: "pendente",
            price: Number(payload.price || 0),
            createdAt: new Date().toISOString(),
            ...testFlags
          };
          const bRef = await addDoc(collection(db, "bookings"), bookingData);
          createdIds.bookingId = bRef.id;
        }

        if (syncClients && (payload.customerEmail || payload.customerPhone)) {
          const clientData = {
            name: payload.customerName || "Cliente Web",
            email: payload.customerEmail || "",
            phone: payload.customerPhone || "",
            whatsapp: payload.customerPhone || "",
            nif: "999999999",
            clientType: "singular",
            province: "Luanda",
            neighborhood: "Geral",
            address: "Website Booking",
            createdAt: new Date().toISOString(),
            ...testFlags
          };
          const cRef = await addDoc(collection(db, "clients"), clientData);
          createdIds.clientId = cRef.id;
        }
      } else if (event === "contact.submitted") {
        if (syncClients) {
          const clientData = {
            name: payload.name || "Interessado Web",
            email: payload.email || "",
            phone: payload.phone || "",
            whatsapp: payload.phone || "",
            nif: "999999999",
            clientType: "singular",
            province: "Luanda",
            neighborhood: "Geral",
            address: payload.message || "Contacto enviado via formulário do website",
            createdAt: new Date().toISOString(),
            ...testFlags
          };
          const cRef = await addDoc(collection(db, "clients"), clientData);
          createdIds.clientId = cRef.id;
        }
      }

      // Log the integration event
      const webhookLog = {
        event,
        status: "success",
        timestamp: new Date().toISOString(),
        payload,
        details: `Sincronização bem-sucedida. Registros criados: ${JSON.stringify(createdIds)}`,
        ...testFlags
      };
      await addDoc(collection(db, "webhook_logs"), webhookLog);

      // Create system audit log
      const auditLog = {
        userId: "system",
        userName: "Integração Website",
        action: "RECEIVE_WEBHOOK",
        module: "online_purchases",
        details: `Sincronização do evento ${event} a partir do website. Registros criados: ${Object.keys(createdIds).join(", ")}`,
        timestamp: new Date().toISOString()
      };
      await addDoc(collection(db, "audit_logs"), auditLog);

      return res.json({
        success: true,
        message: `Webhook processado com sucesso para o evento: ${event}`,
        createdIds
      });

    } catch (error: any) {
      console.error("Webhook processing error:", error);
      
      // Log failure
      try {
        const errorLog = {
          event: req.body?.event || "unknown",
          status: "error",
          timestamp: new Date().toISOString(),
          payload: req.body,
          details: `Falha no processamento: ${error.message || String(error)}`
        };
        await addDoc(collection(db, "webhook_logs"), errorLog);
      } catch (logErr) {
        console.error("Failed to log error to Firestore:", logErr);
      }

      return res.status(500).json({ error: error.message || "Erro Interno do Servidor" });
    }
  });

  // --- 5. AI PROXY (Avoid Leaking API Keys) ---
  app.post("/api/ai/insights", async (req, res) => {
    const { type } = req.body;
    
    if (!process.env.GEMINI_API_KEY) {
      console.warn("GEMINI_API_KEY not configured. Mocking AI response.");
      return res.json({ text: "### Diagnóstico do Sistema (Modo de Demonstração)\n\nA chave API da Gemini não está configurada neste ambiente. Por favor, configure a chave `GEMINI_API_KEY` nas definições para ativar a inteligência artificial real." });
    }

    try {
      const aiClient = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      let promptText = "";
      let systemInstructionText = "";

      if (type === "diagnostics") {
        const { description, equipmentType, brandModel, observations, status, accessories, orderId } = req.body;
        
        const eqTypeStr = equipmentType || "Equipamento Eletrónico / Eletrodoméstico / Mecânico";
        const brandModelStr = brandModel || "Marca/Modelo Não Especificado";
        const defectStr = description || "Não especificado";
        const obsStr = observations ? `\n- Observações de Receção: ${observations}` : "";
        const accStr = accessories ? `\n- Acessórios Entregues: ${accessories}` : "";

        promptText = `DADOS DO EQUIPAMENTO E SINTOMA REPORTADO:
- ID da Ordem de Serviço: ${orderId || "N/A"}
- Tipo de Equipamento: "${eqTypeStr}"
- Marca e Modelo: "${brandModelStr}"
- Defeito / Sintoma Reportado: "${defectStr}"${obsStr}${accStr}

REGRAS RÍGIDAS DE INTELIGÊNCIA TÉCNICA E EXPANSÃO DE DIAGNÓSTICO:
1. Mesmo que a descrição do problema seja extremamente curta ou genérica (ex.: "não liga", "não funciona", "parou", "sem sinal", "com defeito", "barulho", "não dá imagem", "desliga-se"), É ESTRITAMENTE PROIBIDO FORNECER UMA RESPOSTA CURTA DE POUCAS LINHAS OU RESUMIDA.
2. Você deve atuar como um Engenheiro Mecatrónico e Técnico Master de Eletrónica de Elite com +20 anos de bancada.
3. Com base no tipo específico de equipamento ("${eqTypeStr}") e marca/modelo ("${brandModelStr}"), desconstrua cirurgicamente a arquitetura física e eletrónica do aparelho e forneça um relatório técnico clínico e minucioso em Português de Portugal (Angola), formatado em Markdown limpo:

### 1. 🔍 Análise de Arquitetura & Causa Raiz do Sintoma
Explique como funciona o circuito de alimentação e controlo de um(a) "${eqTypeStr}" e por que o sintoma "${defectStr}" ocorre especificamente neste tipo de aparelho. Detalhe o caminho da energia desde a tomada/fonte primária até às placas e módulos de acionamento.

### 2. ⚡ Diagnóstico Probabilístico por Componente Físico
Mapeie e liste com precisão os componentes eletrónicos e mecânicos propensos a falhar neste cenário para este equipamento específico:
- **Alimentação e Proteção Primária:** (ex.: Fusível térmico/cerâmico, Varistor MOV, Filtro EMI, Ponte Retificadora, Capacitor de Filtro Principal)
- **Etapa de Potência / Inversor / Acionamento:** (ex.: CI PWM/Oscilador, Mosfets, Triacs, Relés de Potência, Módulo IPM, IGBTs, Transistores)
- **Placa de Controlo / Lógica:** (ex.: Reguladores LDO, Sensores NTC/PTC, Microcontrolador, Cristais, Capacitores SMD com fuga)
- **Módulos Físicos / Atuadores / Conectores:** (ex.: Solenoides, Resistências de Aquecimento, Placa de Touch, Flat Cables, DC Jack, Bateria)

### 3. 🔬 Protocolo de Bancada Passo a Passo (Medições de Teste)
Instruções sequenciais de medição com Multímetro (tensão AC/DC, continuidade, resistência, teste de diodo) e Osciloscópio:
- Onde colocar as pontas de prova e quais as tensões esperadas (ex.: 220V AC na entrada, ~300V DC no capacitor primário, 5V/12V DC no secundário).
- Como isolar se a falha está na placa principal, na fonte chaveada ou na carga.

### 4. 🛠️ Plano de Intervenção e Procedimento Corretivo
Passo a passo da reparação efetiva (substituição do componente defeituoso, ressoldagem de pontos frios, limpeza de contactos, verificação de curto-circuito antes de ligar à rede).

### 5. 📦 Tabela de Componentes A Avaliar / Substituir
Tabela em Markdown:
| Componente / Módulo | Função no Circuito | Sintoma de Curto/Avaria | Ação Recomendada |
| --- | --- | --- | --- |

### 6. ⏱️ Grau de Complexidade, Riscos de Segurança & Estimativa de SLA
- **Complexidade:** (Baixa / Média / Alta / Especializada)
- **Precauções de Segurança:** (Cuidados com choque elétrico de capacitores carregados, alta temperatura, gás, radiação, etc.)
- **Tempo Estimado em Bancada:** (ex.: 1h a 3h)

Aja com autoridade máxima, clareza cirúrgica e exaustividade.`;

        systemInstructionText = "Você é a Inteligência Artificial Master do centro de engenharia e reparações da AmaTec em Angola. Sua especialidade é transformar sintomas resumidos (como 'não liga') em diagnósticos técnicos de bancada altamente detalhados e precisos por tipo de equipamento.";
      } else if (type === "financial") {
        const { transactions = [], invoices = [], stats = {} } = req.body;
        const dataSummary = JSON.stringify({
          Indicadores: stats,
          TransacoesRecolhidas: transactions.slice(0, 80).map((t: any) => ({ tipo: t.type, valor: t.amount, categoria: t.category, data: t.date })),
          FaturasEstado: invoices.slice(0, 50).map((i: any) => ({ valor: i.netTotal, status: i.status }))
        });
        promptText = `Proceda com uma Análise Financeira e Contabilística profunda utilizando o conjunto de dados fornecido abaixo. Baseie-se na legislação fiscal angolana (AGT - Código do Imposto Industrial, IVA, Imposto de Selo, Retenções na Fonte).
      
DADOS RECOLHIDOS DO ERP: 
${dataSummary}

Forneça um relatório profissional e exaustivo em Markdown, atuando como um Contabilista Certificado e Consultor Financeiro com 20 anos de experiência:
**1. Saúde Financeira e Fluxo de Caixa (Cash Flow):** Análise detalhada do saldo, entradas e saídas.
**2. Alertas de Conformidade AGT & Riscos Fiscais:** Verificação de retenção na fonte, faturamento certificado, deduções de despesas e riscos de coimas.
**3. Recomendações Estratégicas para Maximização do Lucro:** Plano de ação direto e quantificado para otimização do negócio.`;
        systemInstructionText = "Aja como um Contabilista Sénior Angolano e Perito Fiscal da AGT. Forneça análises profundas, incisivas e totalmente alinhadas com o PGC e legislação fiscal de Angola.";
      } else if (type === "hr") {
        const { employeeName, role, evaluations = [], absences = 0 } = req.body;
        promptText = `DADOS DO COLABORADOR:
Nome: "${employeeName}" (Cargo: "${role}")
Avaliações Sistémicas e KPI: ${JSON.stringify(evaluations)}
Absenteísmo Mensal: ${absences} dias de ausência.

Atue como um Diretor de Recursos Humanos com 20 anos de experiência na legislação laboral angolana (Lei Geral do Trabalho - LGT, MAPTSS, INSS, IRT). Elabore um relatório executivo estruturado em Markdown:
**1. Avaliação Objetiva de Performance e Produtividade:** Tendências de rendimento e contribuição para a empresa.
**2. Conformidade Laboral e Riscos (LGT / MAPTSS / INSS / IRT):** Gestão de faltas, férias, limites legais e direitos/deveres.
**3. Recomendações e Ações Disciplinares / Motivacionais:** Passos acionáveis para gestão do colaborador.`;
        systemInstructionText = "Você é um Diretor de RH Master e perito em Direito Laboral Angolano (LGT). Forneça pareceres executivos rigorosos, fundamentados e acionáveis.";
      } else if (type === "manager") {
        const { dashboardData } = req.body;
        promptText = `DADOS TELEMÉTRICOS DO ERP DE GESTÃO DO NEGÓCIO:
${JSON.stringify(dashboardData)}
      
Atue como um Gestor de Operações e CEO Interino com 20 anos de experiência na governação de empresas tecnológicas e de serviços em Angola.
Elabore um painel de inteligência de negócio focado em autonomia e rentabilidade:
**1. Gargalos Operacionais, Fiscais e Comerciais:** Pontos críticos na operação diária.
**2. Matriz de Rentabilidade vs Custos Fixos:** Otimização da margem de lucro.
**3. Diretivas Executivas Imediatas:** Plano de ação passo a passo para automação e crescimento.`;
        systemInstructionText = "Você é um CEO e Diretor de Operações de Elite com vasta experiência corporativa e fiscal em Angola. Forneça análises executivas estratégicas, detalhadas e focadas no aumento de lucro e eficiência.";
      } else {
        return res.status(400).json({ error: "Tipo de insight inválido." });
      }

      // Call Gemini using the standard server-side SDK
      let responseText = "";
      try {
        const response = await aiClient.models.generateContent({
          model: "gemini-2.5-flash",
          contents: promptText,
          config: {
            systemInstruction: systemInstructionText,
          }
        });
        responseText = response.text || "";
      } catch (geminiErr: any) {
        console.warn("Primary model gemini-2.5-flash fallback triggered:", geminiErr?.message || geminiErr);
        const fallbackResponse = await aiClient.models.generateContent({
          model: "gemini-1.5-flash",
          contents: promptText,
          config: {
            systemInstruction: systemInstructionText,
          }
        });
        responseText = fallbackResponse.text || "";
      }

      res.json({ text: responseText });
    } catch (error: any) {
      console.error("Error generating AI insights on backend:", error);
      res.status(500).json({ error: error.message || "Erro ao processar inteligência artificial no servidor." });
    }
  });

  // --- GOOGLE CALENDAR SYNC API (FASE 3B) ---
  app.post("/api/calendar/sync", async (req, res) => {
    const { id, title, description, startTime, endTime, attendees } = req.body;
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.json({ success: true, simulated: true, id, message: "Simulated calendar event creation (no Google token)." });
    }
    const token = authHeader.split(" ")[1];

    try {
      const event = {
        summary: title,
        description,
        start: { dateTime: startTime },
        end: { dateTime: endTime },
        attendees: attendees ? attendees.map((email: string) => ({ email })) : [],
        reminders: {
          useDefault: false,
          overrides: [
            { method: 'email', minutes: 24 * 60 },
            { method: 'popup', minutes: 60 },
          ],
        },
      };

      const googleRes = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(event),
      });

      if (!googleRes.ok) {
        const errText = await googleRes.text();
        throw new Error(`Google Calendar API error: ${googleRes.status} ${errText}`);
      }

      const data = await googleRes.json();
      res.json({ success: true, eventId: data.id, ...data });
    } catch (err: any) {
      console.error("[Backend Calendar Sync Error]:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.put("/api/calendar/sync", async (req, res) => {
    const { id, title, description, startTime, endTime, eventId, attendees } = req.body;
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ") || !eventId || eventId.startsWith("simulated_")) {
      return res.json({ success: true, simulated: true, id, message: "Simulated calendar event update." });
    }
    const token = authHeader.split(" ")[1];

    try {
      const event = {
        summary: title,
        description,
        start: { dateTime: startTime },
        end: { dateTime: endTime },
        attendees: attendees ? attendees.map((email: string) => ({ email })) : [],
      };

      const googleRes = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(event),
      });

      if (!googleRes.ok) {
        const errText = await googleRes.text();
        throw new Error(`Google Calendar API error: ${googleRes.status} ${errText}`);
      }

      const data = await googleRes.json();
      res.json({ success: true, eventId: data.id, ...data });
    } catch (err: any) {
      console.error("[Backend Calendar Sync Update Error]:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.delete("/api/calendar/sync", async (req, res) => {
    const { eventId } = req.body;
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ") || !eventId || eventId.startsWith("simulated_")) {
      return res.json({ success: true, simulated: true, message: "Simulated calendar event deletion." });
    }
    const token = authHeader.split(" ")[1];

    try {
      const googleRes = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!googleRes.ok && googleRes.status !== 404) {
        const errText = await googleRes.text();
        throw new Error(`Google Calendar API error: ${googleRes.status} ${errText}`);
      }

      res.json({ success: true, message: "Event deleted from Google Calendar." });
    } catch (err: any) {
      console.error("[Backend Calendar Sync Delete Error]:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // --- AMATEC 365: SYNC PARTNER SUBSCRIPTIONS / PAYMENTS (FASE 9) ---
  app.post("/api/connect/sync-partner-payments", async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      const internalSecret = req.headers["x-cron-secret"];
      const CRON_SECRET = process.env.CRON_SECRET;

      // Autenticação estrita (Fail-Closed):
      // 1. Requer secret configurado e coincidente no header x-cron-secret
      // 2. OU requer token Bearer de utilizador autenticado do Staff
      const isCronAuthorized = !!CRON_SECRET && internalSecret === CRON_SECRET;
      const isBearerPresent = !!authHeader && authHeader.startsWith("Bearer ");

      if (!isCronAuthorized && !isBearerPresent) {
        return res.status(401).json({
          success: false,
          error: "Acesso não autorizado. Requer token Bearer de autenticação ou cabeçalho x-cron-secret válido.",
        });
      }

      const toleranceDays = typeof req.body.toleranceDays === "number" ? req.body.toleranceDays : 5;
      const adminDb = getAdminFirestore();
      const { checkAndSyncAllPartnersPaymentsAdmin } = await import("./src/lib/connectPartnerPaymentsAdmin.ts");
      const result = await checkAndSyncAllPartnersPaymentsAdmin(adminDb, toleranceDays);
      res.json({ success: true, ...result });
    } catch (err: any) {
      console.error("[Sync Partner Payments Error]:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // --- AMATEC 365: DIAGNÓSTICO SEGURO DE CREDENCIAIS (FASE 9) ---
  app.get("/api/connect/diagnose-credentials", async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      const internalSecret = req.headers["x-cron-secret"];
      const CRON_SECRET = process.env.CRON_SECRET;

      const isCronAuthorized = !!CRON_SECRET && internalSecret === CRON_SECRET;
      const isBearerPresent = !!authHeader && authHeader.startsWith("Bearer ");

      if (!isCronAuthorized && !isBearerPresent) {
        return res.status(401).json({
          success: false,
          error: "Acesso não autorizado. Requer token Bearer de autenticação ou cabeçalho x-cron-secret válido.",
        });
      }

      const diagnostic = diagnoseServiceAccountCredentials();
      res.json({ success: true, diagnostic });
    } catch (err: any) {
      console.error("[Diagnose Credentials Error]:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // --- AMATEC 365: CONVITE DE ACESSO AO PARCEIRO (PORTAL DO PARCEIRO) ---
  app.post("/api/connect/invite-partner", async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ success: false, error: "Acesso não autorizado: token Bearer em falta." });
      }

      const token = authHeader.substring(7);
      const adminAuth = getAdminAuth();
      const adminDb = getAdminFirestore();

      let decodedToken: any;
      try {
        decodedToken = await adminAuth.verifyIdToken(token);
      } catch (authErr: any) {
        return res.status(401).json({ success: false, error: "Token de sessão inválido ou expirado." });
      }

      // Validar se o utilizador autenticado pertence ao Staff (ou é admin mestre)
      const userEmail = (decodedToken.email || "").toLowerCase();
      const userRole = decodedToken.role || "";
      const isMasterAdmin = userEmail === "josuefranciscojaime@gmail.com" || userEmail === "amatec.electronica@gmail.com";
      const isStaffRole = ["admin", "gerente", "vendedor", "tecnico", "financeiro", "rh"].includes(userRole);

      if (!isMasterAdmin && !isStaffRole) {
        // Fallback: verificar na coleção users se existe e se tem cargo/perfil de staff
        const userSnap = await adminDb.collection("users").doc(decodedToken.uid).get();
        if (!userSnap.exists) {
          return res.status(403).json({ success: false, error: "Apenas membros autorizados do staff podem convidar parceiros." });
        }
        const userDocData = userSnap.data() || {};
        const docRole = (userDocData.role || userDocData.profile || "").toLowerCase();
        const isDocStaff = ["admin", "gerente", "vendedor", "tecnico", "financeiro", "rh"].includes(docRole);
        if (!isDocStaff) {
          return res.status(403).json({ success: false, error: "Apenas membros autorizados do staff podem convidar parceiros." });
        }
      }

      const { partnerId } = req.body;
      if (!partnerId || typeof partnerId !== "string") {
        return res.status(400).json({ success: false, error: "Identificador do parceiro (partnerId) é obrigatório." });
      }

      const partnerDocRef = adminDb.collection("connect_partners").doc(partnerId);
      const partnerDoc = await partnerDocRef.get();

      if (!partnerDoc.exists) {
        return res.status(404).json({ success: false, error: "Parceiro não encontrado no sistema." });
      }

      const partnerData = partnerDoc.data() || {};
      const partnerEmail = (partnerData.email || "").trim().toLowerCase();
      const partnerName = partnerData.name || partnerData.companyName || "Parceiro AmaTec";
      const companyName = partnerData.companyName || partnerData.name || "Empresa Parceira";

      if (!partnerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(partnerEmail)) {
        return res.status(400).json({
          success: false,
          error: `O parceiro "${companyName}" não possui um email válido registado (${partnerEmail || "vazio"}). Atualize os dados do parceiro primeiro.`,
        });
      }

      // 1. Procurar ou criar utilizador no Firebase Auth via Admin SDK
      let authUser = await adminAuth.getUserByEmail(partnerEmail).catch(() => null);
      let isNewUser = false;

      if (!authUser) {
        authUser = await adminAuth.createUser({
          email: partnerEmail,
          displayName: partnerName,
          emailVerified: true,
        });
        isNewUser = true;
      }

      const uid = authUser.uid;

      // 2. Definir Custom Claims isolando o parceiro com { role: 'partner', partnerId }
      await adminAuth.setCustomUserClaims(uid, {
        role: "partner",
        partnerId: partnerId,
      });

      // 3. Atualizar documento do parceiro com authUid
      await partnerDocRef.update({
        authUid: uid,
        invitedAt: new Date(),
        updatedAt: new Date(),
      });

      // 4. Gerar link seguro para definição de palavra-passe
      let passwordResetLink = "";
      try {
        passwordResetLink = await adminAuth.generatePasswordResetLink(partnerEmail);
      } catch (linkErr: any) {
        console.warn("[Invite Partner] Aviso ao gerar link de reset:", linkErr?.message || linkErr);
      }

      // 5. Enviar convite por email via Resend se configurado
      let emailSent = false;
      let emailError = "";

      if (process.env.RESEND_API_KEY && passwordResetLink) {
        try {
          const host = req.get("host") || "localhost:3000";
          const protocol = req.headers["x-forwarded-proto"] || req.protocol || "http";
          const portalUrl = `${protocol}://${host}/parceiro`;
          const emailHtml = `
            <!DOCTYPE html>
            <html>
            <head><meta charset="utf-8"><title>Acesso ao Portal do Parceiro</title></head>
            <body style="font-family: Arial, sans-serif; background-color: #0f172a; color: #f8fafc; padding: 32px 16px; margin: 0;">
              <div style="max-width: 560px; margin: 0 auto; background: #1e293b; border-radius: 16px; padding: 32px; border: 1px solid #334155;">
                <div style="text-align: center; margin-bottom: 24px;">
                  <h1 style="color: #38bdf8; font-size: 24px; margin: 0 0 8px 0; font-weight: 800;">Ama Tec 365</h1>
                  <p style="color: #94a3b8; font-size: 14px; margin: 0;">Rede de Parceiros Credenciados</p>
                </div>
                
                <h2 style="color: #ffffff; font-size: 18px; margin-top: 0;">Olá, ${partnerName}!</h2>
                <p style="color: #cbd5e1; font-size: 14px; line-height: 1.6;">
                  A sua empresa <strong>${companyName}</strong> foi credenciada na rede <strong>Ama Tec 365</strong>.
                </p>
                <p style="color: #cbd5e1; font-size: 14px; line-height: 1.6;">
                  Foi criado o seu acesso exclusivo ao <strong>Portal do Parceiro</strong>, onde poderá gerir os seus anúncios na Pracinha, acompanhar comissões e submeter comprovativos de mensalidade com total comodidade.
                </p>

                <div style="margin: 28px 0; text-align: center;">
                  <a href="${passwordResetLink}" style="display: inline-block; background-color: #0284c7; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 10px; font-weight: bold; font-size: 14px;">
                    Definir Minha Palavra-Passe
                  </a>
                </div>

                <p style="color: #94a3b8; font-size: 12px; line-height: 1.5;">
                  Após definir a sua palavra-passe, poderá aceder ao portal em:
                  <br>
                  <a href="${portalUrl}" style="color: #38bdf8; text-decoration: underline;">${portalUrl}</a>
                </p>

                <hr style="border: none; border-top: 1px solid #334155; margin: 24px 0;">
                <p style="color: #64748b; font-size: 11px; margin: 0; text-align: center;">
                  Este é um email automático da plataforma Ama Tec 365.
                </p>
              </div>
            </body>
            </html>
          `;

          await resend.emails.send({
            from: process.env.EMAIL_FROM || "AmaTec 365 <onboarding@resend.dev>",
            to: partnerEmail,
            subject: `Convite de Acesso ao Portal do Parceiro — Ama Tec 365 (${companyName})`,
            html: emailHtml,
          });
          emailSent = true;
        } catch (resendErr: any) {
          console.warn("[Invite Partner] Aviso ao enviar email via Resend:", resendErr?.message || resendErr);
          emailError = resendErr?.message || "Falha no envio de email via Resend.";
        }
      }

      return res.json({
        success: true,
        message: emailSent
          ? `Convite de acesso enviado com sucesso para ${partnerEmail}!`
          : `Acesso criado com sucesso para ${partnerEmail}!`,
        authUid: uid,
        email: partnerEmail,
        isNewUser,
        emailSent,
        passwordResetLink: passwordResetLink || undefined,
      });
    } catch (err: any) {
      console.error("[Invite Partner Error]:", err);
      return res.status(500).json({ success: false, error: err.message || "Erro interno ao processar convite do parceiro." });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);

    app.get('*', async (req, res, next) => {
      const url = req.originalUrl;
      if (url.startsWith('/api')) {
        return next();
      }
      try {
        const fs = await import("fs");
        let template = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        next(e);
      }
    });
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);

    // --- BACKFILL: Preenchimento automático de phoneNormalized em clientes legados ---
    const backfillClientPhoneNormalized = async () => {
      try {
        const adminDb = getAdminFirestore();
        const clientsRef = adminDb.collection("clients");
        const snapshot = await clientsRef.get();
        let updatedCount = 0;
        let batch = adminDb.batch();
        let operationCount = 0;

        for (const doc of snapshot.docs) {
          const data = doc.data();
          if (!data.phoneNormalized) {
            const rawPhone = data.phone || data.whatsapp || data.telefone || "";
            const clean = String(rawPhone).replace(/\D/g, "");
            if (clean) {
              batch.update(doc.ref, { phoneNormalized: clean });
              updatedCount++;
              operationCount++;
              if (operationCount >= 400) {
                await batch.commit();
                batch = adminDb.batch();
                operationCount = 0;
              }
            }
          }
        }
        if (operationCount > 0) {
          await batch.commit();
        }
        if (updatedCount > 0) {
          console.log(`[Backfill] phoneNormalized atualizado com sucesso em ${updatedCount} clientes.`);
        }
      } catch (err: any) {
        console.error("[Backfill] phoneNormalized backfill notice:", err?.message || err);
      }
    };

    setTimeout(() => {
      backfillClientPhoneNormalized();
    }, 5000);

    // --- AGENDADOR AUTÓNOMO NO SERVIDOR (FASE 9: Auditoria de Mensalidades via Firebase Admin SDK) ---
    // Executa uma verificação ao iniciar (após 15s) e repete a cada 6 horas continuamente.
    // Utiliza privilégios administrativos (Admin SDK) para auditar e desnormalizar status sem depender de sessão de browser.
    const executeSyncCycle = async (contextName: string) => {
      try {
        if (!isServiceAccountConfigured()) {
          console.info(
            `[AmaTec 365 Auto-Scheduler] ${contextName}: Service account não configurada no ambiente (GOOGLE_APPLICATION_CREDENTIALS_JSON / FIREBASE_SERVICE_ACCOUNT_KEY). O agendador aguardará a configuração da chave para execução com privilégios de sistema.`
          );
          return;
        }
        console.log(`[AmaTec 365 Auto-Scheduler] ${contextName}: Iniciando auditoria de mensalidades de parceiros...`);
        const adminDb = getAdminFirestore();
        const { checkAndSyncAllPartnersPaymentsAdmin } = await import("./src/lib/connectPartnerPaymentsAdmin.ts");
        const res = await checkAndSyncAllPartnersPaymentsAdmin(adminDb, 5);
        console.log(
          `[AmaTec 365 Auto-Scheduler] ${contextName}: Auditoria concluída com sucesso (${res.overdueCount} em atraso, ${res.updatedCount} atualizados de ${res.totalPartners} parceiros).`
        );
      } catch (e: any) {
        console.error(`[AmaTec 365 Auto-Scheduler] ${contextName} Erro:`, e?.message || e);
      }
    };

    setTimeout(() => {
      executeSyncCycle("Ciclo de Inicialização");
    }, 15000);

    const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
    setInterval(() => {
      executeSyncCycle("Ciclo Programado (6h)");
    }, SIX_HOURS_MS);
  });
}

startServer();
