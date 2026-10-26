import { doc, updateDoc, addDoc, collection } from "firebase/firestore";
import { db } from "../../../src/firebase.ts";
import { 
  assertMocksAllowed, 
  getRequiredAgtCredential, 
  EFFECTIVE_SOFTWARE_CERT_NO, 
  IS_SOFTWARE_CERTIFIED 
} from "../../../src/lib/agtConfig.ts";

export interface AgtSubmissionResult {
  success: boolean;
  status: "SUBMITTED_SUCCESS" | "REJECTED_VALIDATION_ERROR" | "COMMUNICATION_ERROR";
  receiptId?: string;
  submittedAt: string;
  message: string;
  errors?: string[];
  statistics?: {
    totalInvoices: number;
    totalAmount: number;
    totalTax: number;
  };
}

// Configurações e endpoints da AGT
// 3. [TODO] Configurar AGT API endpoint real
const REAL_AGT_API_URL = "https://api.minfin.gov.ao/v1/saft/submeter";
const MOCK_AGT_API_URL = "https://api-homologacao.minfin.gov.ao/v1/saft/submeter";

/**
 * 2. [TODO] Substituir credenciais mock por Google Cloud Secret Manager em produção.
 * Estas credenciais devem ser carregadas de forma segura do Secret Manager.
 */
const GET_AGT_REAL_CREDENTIALS = async () => {
  if (process.env.AGT_MODE === "mock") {
    assertMocksAllowed();
    return {
      clientCertificate: "MOCK_CERTIFICATE_CONTENT",
      privateKey: "MOCK_PRIVATE_KEY_CONTENT",
      apiToken: "MOCK_API_TOKEN_XYZ",
      softwareCertNumber: EFFECTIVE_SOFTWARE_CERT_NO
    };
  }

  if (!IS_SOFTWARE_CERTIFIED) {
    throw new Error("Segurança AGT: Software não possui número de certificação emitido pela AGT. Submissão real bloqueada.");
  }

  return {
    clientCertificate: getRequiredAgtCredential("AGT_CLIENT_CERT_BASE64", process.env.AGT_CLIENT_CERT_BASE64),
    privateKey: getRequiredAgtCredential("AGT_PRIVATE_KEY", process.env.AGT_PRIVATE_KEY),
    apiToken: getRequiredAgtCredential("AGT_API_TOKEN", process.env.AGT_API_TOKEN),
    softwareCertNumber: EFFECTIVE_SOFTWARE_CERT_NO
  };
};

/**
 * Simula a chamada HTTP POST real para o endpoint oficial da AGT utilizando autenticação mTLS.
 * 1. [TODO] Substituir mock POST por https real quando tiver certificado (ex: axios com HTTPS Agent mTLS).
 * 4. [TODO] Testar com staging AGT antes de produção para validar cabeçalhos e mTLS.
 */
export async function postToAgtApi(payload: {
  period: string;
  xml: string;
  hash: string;
  softwareCertNumber: string;
  timestamp: string;
}): Promise<{ status: number; data: any }> {
  if (process.env.AGT_MODE !== "mock") {
    throw new Error("Submissão real à AGT bloqueada: cliente oficial não implementado (Fase 5).");
  }
  assertMocksAllowed();
  console.log(`[MOCK AGT API] Iniciando conexão segura (mTLS) com ${MOCK_AGT_API_URL}...`);
  console.log(`[MOCK AGT API] Enviando payload SAF-T de período ${payload.period} com hash ${payload.hash.substring(0, 16)}...`);
  
  // Simular latência de rede da API real da AGT (600ms para testes mais rápidos e fluídos)
  await new Promise((resolve) => setTimeout(resolve, 600));

  // Validação básica de conformidade do SAF-T antes de simular resposta positiva
  if (!payload.xml || payload.xml.trim() === "") {
    return {
      status: 400,
      data: {
        success: false,
        message: "Erro de Estrutura: O conteúdo XML do ficheiro SAF-T está vazio.",
        errors: ["Missing XML content"]
      }
    };
  }

  if (!payload.hash || payload.hash.length !== 64) {
    return {
      status: 422,
      data: {
        success: false,
        message: "Erro de Validação AGT: O hash de integridade SHA-256 é inválido ou ausente.",
        errors: ["Invalid SHA-256 hash length"]
      }
    };
  }

  // Simulação de resposta bem-sucedida do gateway da AGT
  const randomReceiptId = `REC-AGT-SAFT-2026-${Math.floor(Math.random() * 1000000).toString().padStart(6, "0")}`;
  
  return {
    status: 200,
    data: {
      success: true,
      status: "RECEIVED_AND_ACCEPTED",
      receiptId: randomReceiptId,
      processedAt: new Date().toISOString(),
      message: "Ficheiro SAF-T submetido e validado com sucesso pela AGT.",
      statistics: {
        totalInvoices: 10,
        totalAmount: 107000.00,
        totalTax: 7000.00
      }
    }
  };
}

/**
 * Submete o ficheiro SAF-T gerado para a AGT, atualizando o status correspondente no Firestore.
 * Suporta submissões automáticas ou manuais com retentativas.
 */
export async function submitSaftToAgt(
  submissionId: string,
  period: string,
  saftXml: string,
  hash: string
): Promise<AgtSubmissionResult> {
  const timestamp = new Date().toISOString();
  
  try {
    const credentials = await GET_AGT_REAL_CREDENTIALS();
    
    const payload = {
      period,
      xml: saftXml,
      hash,
      softwareCertNumber: credentials.softwareCertNumber,
      timestamp
    };

    // Caso de simulação de erro de rede em testes
    if (saftXml === "TRIGGER_NETWORK_ERROR") {
      throw new Error("ETIMEDOUT: Connection refused to api.minfin.gov.ao");
    }

    // Chamada simulada/real ao endpoint AGT
    const response = await postToAgtApi(payload);

    if (response.status === 200 && response.data.success) {
      const result: AgtSubmissionResult = {
        success: true,
        status: "SUBMITTED_SUCCESS",
        receiptId: response.data.receiptId,
        submittedAt: timestamp,
        message: response.data.message,
        statistics: response.data.statistics
      };

      // Se em ambiente de teste (mockFirestore configurado), atualizamos o mock
      const mockDb = (global as any).mockFirestore;
      if (mockDb) {
        if (!mockDb.submissions) mockDb.submissions = {};
        mockDb.submissions[submissionId] = {
          ...mockDb.submissions[submissionId],
          status: "SUBMITTED",
          receiptId: result.receiptId,
          submittedAt: result.submittedAt,
          message: result.message,
          responseLogs: `[${timestamp}] API 200 OK: ${result.message}`,
          statistics: result.statistics
        };
      } else {
        // Atualiza o documento de submissão no Firestore real
        const submissionRef = doc(db, "agtSubmissions", submissionId);
        await updateDoc(submissionRef, {
          status: "SUBMITTED",
          receiptId: result.receiptId,
          submittedAt: result.submittedAt,
          message: result.message,
          responseLogs: `[${timestamp}] API 200 OK: ${result.message}`,
          statistics: result.statistics
        });
      }

      return result;
    } else {
      const result: AgtSubmissionResult = {
        success: false,
        status: "REJECTED_VALIDATION_ERROR",
        submittedAt: timestamp,
        message: response.data?.message || "Erro na validação do SAF-T pela AGT",
        errors: response.data?.errors || []
      };

      const mockDb = (global as any).mockFirestore;
      if (mockDb) {
        if (!mockDb.submissions) mockDb.submissions = {};
        mockDb.submissions[submissionId] = {
          ...mockDb.submissions[submissionId],
          status: "REJECTED",
          submittedAt: result.submittedAt,
          message: result.message,
          errors: result.errors,
          responseLogs: `[${timestamp}] API 422 REJECTED: ${result.message}. Erros: ${result.errors?.join(", ")}`
        };
      } else {
        const submissionRef = doc(db, "agtSubmissions", submissionId);
        await updateDoc(submissionRef, {
          status: "REJECTED",
          submittedAt: result.submittedAt,
          message: result.message,
          errors: result.errors,
          responseLogs: `[${timestamp}] API 422 REJECTED: ${result.message}. Erros: ${result.errors?.join(", ")}`
        });
      }

      return result;
    }
  } catch (err: any) {
    const errorMessage = err instanceof Error ? err.message : "Erro desconhecido de comunicação";
    const result: AgtSubmissionResult = {
      success: false,
      status: "COMMUNICATION_ERROR",
      submittedAt: timestamp,
      message: `Falha de rede / timeout na comunicação com a AGT: ${errorMessage}`
    };

    const mockDb = (global as any).mockFirestore;
    if (mockDb) {
      if (!mockDb.submissions) mockDb.submissions = {};
      mockDb.submissions[submissionId] = {
        ...mockDb.submissions[submissionId],
        status: "FAILED_COMMUNICATION",
        submittedAt: result.submittedAt,
        message: result.message,
        responseLogs: `[${timestamp}] ERROR: ${result.message}`
      };
    } else {
      try {
        const submissionRef = doc(db, "agtSubmissions", submissionId);
        await updateDoc(submissionRef, {
          status: "FAILED_COMMUNICATION",
          submittedAt: result.submittedAt,
          message: result.message,
          responseLogs: `[${timestamp}] ERROR: ${result.message}`
        });
      } catch (dbErr) {
        console.error("Falha ao salvar log de erro no Firestore:", dbErr);
      }
    }

    return result;
  }
}
