import crypto from "crypto";
import fs from "fs";
import path from "path";
import os from "os";

/**
 * Script de Geração de Par de Chaves RSA 2048 para Assinatura Fiscal AGT (Fase 3).
 * 
 * Regras Estritas:
 * 1. Gera par RSA 2048 no formato SPKI (pública) e PKCS#8 (privada).
 * 2. Grava a chave privada num ficheiro com permissão 0600 FORA do repositório.
 * 3. NUNCA imprime a chave privada na consola.
 * 4. Imprime APENAS a chave pública na consola para envio/registo junto da AGT.
 */
function generateAgtSoftwareKey() {
  console.log("==================================================================");
  console.log("   GERADOR DE CHAVES RSA 2048 PARA ASSINATURA FISCAL AGT         ");
  console.log("==================================================================\n");

  console.log("[1/3] A gerar par de chaves RSA 2048 (PKCS#8 / SPKI)...");
  const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: {
      type: "spki",
      format: "pem"
    },
    privateKeyEncoding: {
      type: "pkcs8",
      format: "pem"
    }
  });

  // Determinar diretório seguro FORA do repositório
  const defaultDir = path.resolve(os.homedir(), ".agt_keys");
  const targetDir = process.env.AGT_KEY_OUT_DIR || defaultDir;

  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true, mode: 0o700 });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const privateKeyFileName = `agt_software_signing_key_private_${timestamp}.pem`;
  const privateKeyPath = path.join(targetDir, privateKeyFileName);
  const symlinkPath = path.join(targetDir, "agt_software_signing_key_private.pem");

  // Gravar chave privada com permissões restritas 0600 (apenas proprietário pode ler/escrever)
  fs.writeFileSync(privateKeyPath, privateKey, { encoding: "utf-8", mode: 0o600 });
  fs.chmodSync(privateKeyPath, 0o600);

  try {
    if (fs.existsSync(symlinkPath)) fs.unlinkSync(symlinkPath);
    fs.symlinkSync(privateKeyPath, symlinkPath);
  } catch {
    // Em sistemas onde symlink não é permitido, copia com permissão 600
    fs.writeFileSync(symlinkPath, privateKey, { encoding: "utf-8", mode: 0o600 });
    fs.chmodSync(symlinkPath, 0o600);
  }

  console.log(`[2/3] 🟢 Chave privada gravada em segurança em:`);
  console.log(`      ${privateKeyPath}`);
  console.log(`      Permissões aplicadas: 0600 (-rw-------)`);
  console.log(`      AVISO: A chave privada NUNCA é exibida nesta consola nem armazenada no Git.\n`);

  console.log("[3/3] 🟢 CHAVE PÚBLICA OFICIAL (SPKI PEM) — REGISTO JUNTO DA AGT:");
  console.log("------------------------------------------------------------------");
  console.log(publicKey.trim());
  console.log("------------------------------------------------------------------\n");

  console.log("==================================================================");
  console.log("   PRÓXIMOS PASSOS PARA PROVISÃO NO GOOGLE SECRET MANAGER         ");
  console.log("==================================================================");
  console.log("1. Criar segredo da chave privada (apenas acessível pelo servidor):");
  console.log(`   gcloud secrets create AGT_SOFTWARE_SIGNING_KEY_PRIVATE \\`);
  console.log(`     --data-file="${privateKeyPath}" \\`);
  console.log(`     --replication-policy="automatic"\n`);
  console.log("2. Criar segredo da chave pública:");
  console.log(`   gcloud secrets create AGT_SOFTWARE_SIGNING_KEY_PUBLIC \\`);
  console.log(`     --data-file=<(echo '${publicKey.replace(/\n/g, "\\n")}') \\`);
  console.log(`     --replication-policy="automatic"\n`);
  console.log("3. Atribuir papel 'roles/secretmanager.secretAccessor' à conta de serviço.");
  console.log("==================================================================\n");
}

generateAgtSoftwareKey();
