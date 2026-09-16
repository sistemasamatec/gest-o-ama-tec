# Plano de Implementação da Fase 13 — Roadmap de 16 Semanas (Implementation Roadmap)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 13 — Proprietary AI Models, Copilots & Edge Intelligence  
**Duração Total:** 16 Semanas (4 Meses)  

---

## 🗓️ Cronograma Geral de Execução (Gantt Executivo)

```
Semanas  1-4  : [ Curadoria de Dados, Anonimização & SFT do AmaTec Health-LLM ]
Semanas  5-8  : [ Treino DPO, Fine-Tuning & Implementação dos Guardrails ]
Semanas  9-12 : [ Desenvolvimento & Lançamento dos 4 Copilots Especializados ]
Semanas 13-14 : [ Quantização & Lançamento do Motor Edge AI Offline ]
Semanas 15-16 : [ Auditoria de Segurança, EU AI Act & Rollout Global ]
```

---

## 📌 Detalhamento Semanal das Entregas

### 🔹 Semanas 1 a 4: Fundação de Dados e Treino do Modelo Base
- Anonimização de 10M+ registos de ASOs, prontuários e legislação de Angola/OIT.
- Instalação de clusters de treino GPU A100 e configuração do ambiente Unsloth / HuggingFace.

### 🔹 Semanas 5 a 8: Alinhamento Clínico e Redução de Alucinações
- Fine-Tuning supervisionado (SFT) e Direct Preference Optimization (DPO) com validação de junta médica.
- Testes de precisão em terminologias ICD-11, LOINC e regras da MAPTSS.

### 🔹 Semanas 9 a 12: Integração dos 4 Copilots na Plataforma ERP
- **Doctor-Copilot:** Integração no fluxo de emissão de ASOs.
- **HR-Copilot:** Integração no painel de gestão de absentismo e relatórios MAPTSS.
- **Personal Health Copilot:** Lançamento na app móvel iOS/Android.
- **Workplace Safety Copilot:** Implementação do motor de Visão Computacional para inspeção de EPIs.

### 🔹 Semanas 13 a 14: Quantização & Modo Offline (Edge AI)
- Quantização do modelo para formato GGUF e ONNX.
- Testes de inferência em smartphones sem ligação à rede em minas e plataformas offshore.

### 🔹 Semanas 15 a 16: Certificação de Segurança e Deploy Global
- Testes de penetração, auditoria de conformidade GDPR/HIPAA/LPDP e lançamento oficial para a base de 50.000+ utilizadores.
