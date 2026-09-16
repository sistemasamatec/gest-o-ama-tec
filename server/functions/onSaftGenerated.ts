import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { submitSaftToAgt } from "../lib/agt/agtWebhook";

/**
 * Cloud Function Trigger: onSaftGenerated
 * 
 * Este trigger de produção é acionado automaticamente sempre que um novo registo de submissão
 * é criado na coleção 'agtSubmissions' do Firestore. Ele inicia a transmissão eletrónica direta
 * para a API da AGT através do webhook do motor fiscal.
 * 
 * Para fazer o deploy desta função para a infraestrutura Google Cloud:
 * Command: firebase deploy --only functions:onSaftGenerated
 */
export const onSaftGenerated = onDocumentCreated("agtSubmissions/{submissionId}", async (event) => {
  const snapshot = event.data;
  if (!snapshot) {
    console.log("Nenhum dado encontrado no snapshot do evento.");
    return;
  }

  const submissionId = event.params.submissionId;
  const data = snapshot.data();
  const period = data.period;
  const hash = data.hash;
  const xml = data.xml;
  const isValid = data.isValid;
  const status = data.status;

  console.log(`[TRIGGER CLOUD FUNCTION] Detetado novo ficheiro SAF-T gerado para o período: ${period}`);
  console.log(`ID do Documento: ${submissionId} | Hash: ${hash}`);

  // Evita auto-submeter se já estiver submetido ou for inválido estruturalmente
  if (status && status !== "GENERATED" && status !== "PENDING") {
    console.log(`Submissão com status '${status}'. Ignorando auto-transmissão.`);
    return;
  }

  if (!isValid) {
    console.warn("O ficheiro SAF-T gerado possui erros de validação XSD. Não será enviado à AGT.");
    return;
  }

  if (!xml) {
    console.error("Conteúdo XML do SAF-T ausente na submissão. Abortando.");
    return;
  }

  try {
    console.log(`Iniciando transmissão automatizada para a AGT...`);
    const result = await submitSaftToAgt(submissionId, period, xml, hash);
    console.log(`Transmissão automática concluída com sucesso. Resultado:`, result);
  } catch (err) {
    console.error("Erro catastrófico no processamento automático de submissão à AGT:", err);
  }
});
