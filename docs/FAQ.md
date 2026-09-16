# FAQ — Perguntas Frequentes (Saúde Ocupacional v1.0)

Este documento reúne 28 perguntas e respostas frequentes para esclarecimento rápido sobre o funcionamento, regras de negócio e utilização técnica do módulo de **Saúde Ocupacional v1.0** no Ama Tec ERP.

---

## 1. Utilização Geral do Módulo

### Q1.1: Como posso aceder ao módulo de Saúde Ocupacional no ERP?
**R:** Inicie sessão no Ama Tec ERP com as suas credenciais corporativas e clique no menu lateral **"Saúde Ocupacional"**. O acesso às funcionalidades dependerá do seu perfil (Colaborador, RH, Médico, Técnico ou Admin).

### Q1.2: Posso aceder ao módulo a partir do meu telemóvel?
**R:** Sim. A interface é totalmente responsiva e acessível em smartphones e tablets através de qualquer navegador web moderno.

### Q1.3: Quais são os perfis de utilizador disponíveis no sistema?
**R:** Existem 5 papéis (roles): `admin` (gestão total), `medico` (acesso clínico pleno), `rh` (gestão de ASOs e EPIs), `tecnico` (estação biométrica) e `colaborador` (consulta pessoal).

### Q1.4: Onde posso consultar o manual completo do meu perfil?
**R:** Na pasta de documentação `/docs/` do sistema estão disponíveis os manuais em formato Markdown (`GUIDE-COLLABORATOR.md`, `GUIDE-DOCTOR.md`, `GUIDE-HR.md` e `GUIDE-ADMIN.md`).

---

## 2. Segurança & Privacidade de Dados

### Q2.1: O meu chefe ou colega de trabalho consegue ver o meu diagnóstico médico?
**R:** Não. Os diagnósticos clínicos são confidenciais e restritos ao Médico Ocupacional. O RH e os supervisores apenas visualizam o estado de aptidão laboral (Apto ou Inapto).

### Q2.2: Onde são armazenados os dados de saúde?
**R:** Todos os dados são guardados em bases de dados encriptadas (Google Cloud Firestore e Firebase Storage) com encriptação AES-256 e ligações protegidas via TLS 1.3.

### Q2.3: Como é feita a auditoria de quem acedeu à minha ficha?
**R:** Cada consulta ou alteração efetuada em fichas médicas gera um registo imutável na coleção `audit_logs` com o e-mail do operador, data, hora e endereço IP.

### Q2.4: O sistema cumpre com as exigências da LGPD/RGPD?
**R:** Sim. O módulo cumpre os princípios de minimização de dados, direito de acesso transparente e conservação em arquivo seguro pelo prazo legal exigido.

---

## 3. Medições Biométricas & Alertas Críticos

### Q3.1: Quais são os sinais vitais medidos na Smart Health Station?
**R:** A estação mede Pressão Arterial (Sistólica/Diastólica), Frequência Cardíaca (bpm), Saturação de Oxigénio (SpO2 %), Temperatura Corporal (°C), Glicemia Capilar (mg/dL) e IMC.

### Q3.2: O que significa um alerta de cor amarela no sistema?
**R:** Indica uma ligeira alteração biométrica (ex.: pressão arterial limítrofe). Recomenda-se repousar 15 minutos e repetir a medição na estação.

### Q3.3: O que acontece quando é gerado um alerta vermelho (Crítico)?
**R:** O sistema notifica imediatamente a equipa médica e de RH no painel do ERP para que o colaborador seja assistido de urgência.

### Q3.4: Como resolver ou fechar um alerta médico ativo?
**R:** Apenas utilizadores com permissão médica ou de RH podem abrir o detalhe do alerta, registar a conduta adotada e alterar o estado para "Resolvido".

### Q3.5: As medições da estação substituem uma consulta de saúde?
**R:** Não. A Smart Health Station é uma ferramenta de triagem preventiva e acompanhamento de rotina, não substituindo o diagnóstico médico individualizado.

---

## 4. Exames Ocupacionais & Atestados (ASO)

### Q4.1: Quais são os tipos de exames ASO suportados?
**R:** O sistema suporta exames Admissional, Periódico, Mudança de Função, Retorno ao Trabalho e Demissional.

### Q4.2: Quem pode emitir e anexar o ASO no portal?
**R:** O registo de exames ASO é efetuado pelo Médico Ocupacional ou pela equipa autorizada de RH mediante upload do certificado digital assinado.

### Q4.3: O que fazer quando um ASO está prestes a caducar?
**R:** O sistema sinaliza a amarelo os exames que caducam nos próximos 30 dias, permitindo ao RH emitir uma convocatória para o exame periódico.

### Q4.4: O que significa o parecer "Apto com Restrições"?
**R:** Significa que o colaborador pode exercer a sua função desde que respeite limitações específicas impostas pelo médico (ex.: proibições de carga pesada).

---

## 5. Equipamentos de Proteção Individual (EPI)

### Q5.1: Como é registada a entrega de um novo EPI?
**R:** No separador "Gestão de EPI", o RH ou Técnico seleciona o colaborador, indica o nome do equipamento, quantidade, número do CA e faz o upload do comprovativo assinado.

### Q5.2: Como sei quando devo substituir o meu EPI?
**R:** O sistema calcula a data de substituição e notifica o colaborador e o RH antes da caducidade do equipamento.

### Q5.3: O que fazer se um EPI for danificado antes da data de substituição?
**R:** O colaborador deve solicitar a substituição antecipada no portal. O RH regista a troca no histórico como "Substituição por Danos".

### Q5.4: O que é o Certificado de Aprovação (CA) do EPI?
**R:** É o número de homologação oficial emitido pelos órgãos competentes que atesta a conformidade e qualidade de segurança do equipamento.

---

## 6. Suporte & Resolução de Problemas Técnicos

### Q6.1: O que fazer se aparecer o erro "Missing or insufficient permissions"?
**R:** Verifique se está ligado com a conta correta. Se o problema persistir, contacte o Administrador do ERP para ajustar o seu papel (role).

### Q6.2: Como recuperar a minha palavra-passe de acesso?
**R:** Na ecrã de login, clique em "Esqueceu a sua palavra-passe?" para receber um link seguro de redefinição no seu e-mail.

### Q6.3: Os PDFs de ASO e comprovativos não abrem. Como resolver?
**R:** Garanta que o seu navegador permite pop-ups para o domínio do ERP e que o ficheiro descarregado está no formato PDF padrão.

### Q6.4: A estação biométrica perdeu a ligação à internet. Os dados perdem-se?
**R:** Não. O sistema guarda os registos em memória local e sincroniza tudo com a nuvem assim que a ligação for reestabelecida.

---

## 7. Conformidade Legal & Regulamentar

### Q7.1: O módulo cumpre as normas do MAPTSS e do Ministério da Saúde de Angola?
**R:** Sim. O módulo foi desenhado conforme os requisitos legais vigentes em Angola para medicina do trabalho e HST.

### Q7.2: Qual é o prazo legal de conservação dos registos de saúde?
**R:** Os ficheiros de ASO e dados médicos são preservados em nuvem segura durante o período regulamentar de 20 anos.

### Q7.3: Onde posso consultar a arquitetura de segurança detalhada?
**R:** Consulte o ficheiro `/docs/SECURITY.md` para mais pormenores sobre encriptação, RBAC e regras do Firestore.
