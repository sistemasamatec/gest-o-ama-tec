# Guia do Médico Ocupacional — Saúde Ocupacional

## Visão Geral & Nível de Acesso

Como **Médico Ocupacional**, dispõe do nível máximo de acesso clínico na plataforma **Ama Tec ERP — Saúde Ocupacional v1.0**. As suas permissões autorizam a consulta de fichas anamnésicas completas, validação de leituras biométricas, triagem de alertas críticos, emissão de Atestados de Saúde Ocupacional (ASO) e homologação de laudos médicos.

---

## 1. Revisão de Fichas Médicas

Para consultar o histórico clínico completo de qualquer colaborador:
1. Aceda ao separador **"Saúde Ocupacional"** > **"Fichas Médicas"**.
2. Utilize a barra de pesquisa para procurar pelo nome, ID de colaborador ou departamento.
3. Clique em **"Ver Ficha Clínica Complete"** para analisar:
   * Antecedentes pessoais, alergias e medicação de uso diário.
   * Evolução do IMC e tendências antropométricas.
   * Histórico de ASOs anteriores e restrições de trabalho vigentes.

---

## 2. Passo a Passo para Registar e Emitir ASO

1. No painel de controlo, selecione a opção **"Emitir / Registar ASO"**.
2. Selecione o colaborador pretendido.
3. Escolha a **Modalidade de Exame Ocupacional:**
   * `Admissional` | `Periódico` | `Mudança de Função` | `Retorno ao Trabalho` | `Demissional`.
4. Defina a **Data do Exame** e o **Prazo de Validade** (ex.: 12 meses).
5. Selecione o **Resultado do Exame:**
   * ✅ **Apto:** Sem restrições operacionais.
   * ⚠️ **Apto com Restrições:** Especifique o campo de restrições (ex.: *"Proibido trabalho em altura acima de 2 metros"*, *"Obrigatório uso de protetor auricular reforçado"*).
   * ❌ **Inapto:** O colaborador fica temporariamente impedido de exercer a função.
6. **Anexo de Documento:** Faça o upload do ficheiro digital assinado (PDF) do certificado ASO.
7. Preencha a sua identificação de registo clínico (Ex.: *Ordem dos Médicos de Angola - Nº 4412*).
8. Clique em **"Guardar e Homologar ASO"**.

---

## 3. Monitorização Biométrica & Gestão de Alertas

* **Alertas Automáticos:** Sempre que a Smart Health Station deteta leituras fora dos parâmetros de segurança (ex.: Pressão Arterial > 140/90 mmHg ou SpO2 < 95%), é gerado um alerta em **"Alertas Ativos"**.
* **Triagem Médica:**
  1. Clique no alerta crítico.
  2. Escolha **"Analisar Caso"** ou **"Convocar Colaborador"**.
  3. Após avaliação clínica, registe as notas de resolução e marque o alerta como **"Resolvido"**.

---

## 4. Disparo Manual de Alertas Clínicos

Caso observe um padrão preocupante no histórico de um colaborador durante uma consulta preventiva:
1. Abra a Ficha do Colaborador.
2. Clique no botão **"Disparar Alerta Médico"**.
3. Defina o nível de urgência (*Atenção* ou *Crítico*) e adicione a recomendação clínica imediata.
4. O sistema notificará a equipa de RH para eventual readequação temporária de posto.

---

## 5. Criação de Consultas e Follow-Ups

Para agendar o acompanhamento de colaboradores com condições crónicas ou pós-incidente:
1. Vá ao separador **"Acompanhamentos (Follow-ups)"** > **"Novo Agendamento"**.
2. Selecione o colaborador, especialidade requerida e data da consulta.
3. Insira as instruções preparatórias (ex.: *"Realizar jejum de 8 horas para teste glicémico"*).
4. O evento é sincronizado automaticamente com o calendário do colaborador e do RH.

---

## 6. Geração de Laudos e Relatórios Anuais

1. Aceda a **"Relatórios & Laudos Médicos"**.
2. Selecione o modelo pretendo (ex.: *Relatório Anual do Programa de Controlo Médico de Saúde Ocupacional - PCMSO*).
3. Especifique o período analítico e o departamento.
4. Clique em **"Gerar e Assinar Laudo"**. O relatório será exportado em formato PDF de alta resolução com cabeçalho oficial da empresa.

---

## Segurança, Ética & Retenção de Dados

* 🔐 **Segredo Profissional:** As notas de diagnóstico e registos médicos confidenciais são protegidos por encriptação e visíveis unicamente por pessoal médico credenciado.
* 📜 **Tempo de Conservação:** De acordo com os requisitos legais de saúde ocupacional, todos os registos clínicos e ASOs são arquivados na nuvem por um período de 20 anos.

---

## Dúvidas Frequentes (FAQ do Médico)

### 1. Como posso alterar o parecer de um ASO já emitido?
Aceda ao histórico de ASOs do colaborador, selecione o exame emitido e clique em *"Editar Registo"*. Todas as edições ficam gravadas no registo de auditoria.

### 2. O que acontece quando declaro um colaborador "Inapto"?
O sistema atualiza imediatamente o estado do colaborador no ERP para *"Afastado / Inapto Médico"* e notifica o RH de forma confidencial para suspensão de tarefas operacionais.

### 3. Como posso exportar o mapa anual de exames realizados?
Vá a *Relatórios* > *Mapa de Aptidão Ocupacional* e selecione o formato Excel ou PDF.

### 4. É possível configurar limiares de alerta personalizados por função?
Sim. Nas configurações médicas, pode definir limiares mais rigorosos de pressão ou esforço para funções de alto risco (ex.: motoristas de pesados, operadores de grua).

### 5. Onde encontro a assinatura digital dos laudos?
Os laudos gerados utilizam o token do utilizador e hash de validação único impresso no rodapé do documento PDF.

### 6. Posso anexar exames complementares externos (ex.: ECG, Audiometria)?
Sim. Na ficha médica do colaborador, utilize a opção *"Anexar Exame Complementar"* para carregar ficheiros PDF ou imagens.

### 7. Como gerir colaboradores com restrições temporárias?
Defina o ASO como *"Apto com Restrições"* com uma data de validade reduzida (ex.: 30 ou 60 dias) para reavaliação obrigatória.

### 8. O que fazer em caso de indisponibilidade de internet no estaleiro?
A Smart Health Station guarda as medições biométricas localmente e sincroniza tudo com o Firestore assim que a ligação for restabelecida.

### 9. Como é garantida a privacidade dos diagnósticos perante o RH?
O RH apenas recebe o resultado sumário de aptidão (Apto/Inapto/Restrição) e validades de prazos, permanecendo a causa médica detalhada reservada ao médico.

### 10. Como solicitar suporte técnico urgente durante a utilização do módulo?
Clique no botão *"Suporte do ERP"* no canto inferior do ecrã para abrir um bilhete com prioridade crítica junto do Administrador do Sistema.
