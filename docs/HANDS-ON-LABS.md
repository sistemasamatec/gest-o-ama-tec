# Guia de Laboratórios Práticos (Hands-On Labs)

---

## 🧪 LAB 1: Colaborador (Duração: 15 Minutos)

### Objetivos do Lab
Aprender a aceder ao portal, consultar a ficha médica, analisar o histórico biométrico e agendar uma consulta preventiva.

### Exercício 1.1: Login e Navegação no ERP (3 min)
1. Abra o navegador web no seu dispositivo e aceda à URL do ambiente de Staging.
2. Efetue login com a conta de teste: `colaborador.teste@amatec.co.ao` / `Senha123!`.
3. No menu lateral esquerdo, clique no ícone **"Saúde Ocupacional"**.
* **Resultado Esperado:** O painel principal de saúde do colaborador é exibido com o seu nome e dados sumários.

### Exercício 1.2: Consulta da Ficha Médica (5 min)
1. Clique no separador **"Ficha Médica"**.
2. Verifique os dados apresentados: Grupo Sanguíneo, Alergias, Contacto de Emergência e Altura/Peso.
3. Clique em *"Ver Histórico do IMC"*.
* **Resultado Esperado:** O gráfico de evolução do IMC é apresentado sem erros.

### Exercício 1.3: Agendamento de Consulta Preventiva (7 min)
1. Clique no separador **"Consultas & Follow-ups"**.
2. Clique no botão **"Solicitar Acompanhamento"**.
3. Preencha o formulário:
   * **Motivo:** *Acompanhamento de Rotina*
   * **Data Pretendida:** *Amanhã às 10:00*
   * **Notas:** *Solicito verificação de medição de pressão.*
4. Clique em **"Confirmar Agendamento"**.
* **Resultado Esperado:** A consulta surge na lista com o estado **"Agendado"** com cor verde.

---

## 🧪 LAB 2: Recursos Humanos & SST (Duração: 45 Minutos)

### Objetivos do Lab
Interpretar KPIs do dashboard, registar entrega de EPI com upload de comprovativo, gerir validades de ASOs e exportar relatórios de conformidade.

### Exercício 2.1: Análise do Dashboard e KPIs (10 min)
1. Faça login como RH: `rh.teste@amatec.co.ao` / `Senha123!`.
2. Aceda a **"Saúde Ocupacional"**.
3. Analise os 4 cartões de KPI no topo do painel.
4. Clique no cartão **"ASOs a Caducar"** para filtrar a tabela.
* **Resultado Esperado:** A tabela refiltra instantaneamente mostrando apenas os exames com vencimento nos próximos 30 dias.

### Exercício 2.2: Registar Entrega de EPI (20 min)
1. Aceda ao separador **"Gestão de EPI"** > **"Nova Entrega"**.
2. Selecione o colaborador `Carlos Manuel Silva (EMP_001)`.
3. Preencha os campos:
   * **Equipamento:** *Bota de Proteção S3 com Biqueira de Aço*
   * **Número CA:** `CA-44102`
   * **Quantidade:** `1`
   * **Data de Entrega:** *Data Atual*
   * **Validade:** *12 Meses após data atual*
4. Faça o upload do ficheiro PDF de teste `comprovativo_epi_sample.pdf`.
5. Clique em **"Registar Entrega"**.
* **Resultado Esperado:** A entrega é gravada na coleção `healthEPIs` e a taxa de conformidade no dashboard é atualizada.

### Exercício 2.3: Convocatória para Exame ASO Periódico & Relatório (15 min)
1. Vá ao separador **"Exames & ASOs"**.
2. Localize um colaborador com ASO a caducar e clique em **"Enviar Convocatória"**.
3. De seguida, clique no botão **"Exportar Relatório"** no canto superior direito e selecione **"Exportar para Excel"**.
* **Resultado Esperado:** O ficheiro `.xlsx` com o mapa de conformidade de ASOs é transferido com sucesso.

---

## 🧪 LAB 3: Médico Ocupacional (Duração: 60 Minutos)

### Objetivos do Lab
Consultar histórico clínico, emitir ASO com restrições, realizar triagem na Smart Health Station, registrar alertas e emitir laudo assinado digitalmente.

### Exercício 3.1: Consulta e Avaliação Clínica de Ficha (10 min)
1. Faça login como Médico: `medico.teste@amatec.co.ao` / `Senha123!`.
2. Aceda a **"Fichas Médicas"** e pesquise pelo colaborador `EMP_001`.
3. Abra a ficha e analise o histórico de hipertensão e leituras biométricas.

### Exercício 3.2: Emissão de ASO com Restrição (20 min)
1. Vá a **"Exames & ASOs"** > **"Novo Registo de ASO"**.
2. Preencha os dados do exame:
   * **Colaborador:** `Carlos Manuel Silva (EMP_001)`
   * **Tipo de Exame:** `Periódico`
   * **Data do Exame:** *Data Atual* | **Validade:** *1 Ano*
   * **Resultado:** `Apto com Restrições`
   * **Restrições:** *Impedido de realizar trabalhos em altura superior a 2 metros e condução de veículos pesados.*
3. Faça o upload do certificado assinado `aso_certificado_sample.pdf`.
4. Insira a Ordem dos Médicos: `Ordem dos Médicos de Angola - CÓD 4412`.
5. Clique em **"Guardar e Homologar ASO"**.
* **Resultado Esperado:** O ASO é gravado na coleção `healthASOs` e o estado do colaborador reflete a restrição.

### Exercício 3.3: Triagem de Alerta Biométrico & Laudo (30 min)
1. Vá ao separador **"Alertas Ativos"** e selecione um alerta crítico de pressão arterial.
2. Clique em **"Analisar Caso"** e preencha as notas médicas de resolução.
3. Aceda a **"Relatórios & Laudos"** > **"Novo Laudo"**.
4. Preencha o parecer de acompanhamento, assine digitalmente e clique em **"Exportar Laudo PDF"**.
* **Resultado Esperado:** O documento PDF do laudo é gerado em ecrã com o hash de validação único.

---

## 🧪 LAB 4: Administrador de TI (Duração: 45 Minutos)

### Objetivos do Lab
Atribuir papéis a utilizadores, auditar acessos via `audit_logs` e executar rotina de backup e teste de restauro no Firestore.

### Exercício 4.1: Atribuição e Teste de Roles (15 min)
1. Faça login como Admin: `admin.teste@amatec.co.ao` / `Senha123!`.
2. Aceda a **"Administração"** > **"Utilizadores"**.
3. Selecione o utilizador `tecnico.estacao@amatec.co.ao` e altere a role para `tecnico`.
4. Guarde as alterações e verifique a atualização na coleção `users`.

### Exercício 4.2: Consulta do Registo de Auditoria (`audit_logs`) (15 min)
1. Vá ao separador **"Logs do Sistema"** > **"Auditoria de Saúde"**.
2. Filtre os logs pela ação `CREATE_ASO_EXAM`.
3. Verifique se o log gerado no Lab 3 surge com o e-mail do médico, IP e carimbo de data/hora correto.

### Exercício 4.3: Teste de Execução de Backup Manual (15 min)
1. Abra o terminal com o ambiente de testes do Google Cloud SDK configurado.
2. Execute o comando de exportação de teste:
```bash
npx tsx scripts/seed_health_data.ts
```
3. Confirme que os documentos das 6 coleções de saúde foram gravados e validados no Firestore.
* **Resultado Esperado:** O script responde com a mensagem `SUCCESS: All 30+ health documents populated successfully!`.
