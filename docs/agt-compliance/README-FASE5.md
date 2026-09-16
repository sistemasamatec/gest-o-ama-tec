# Fase 5: Modo Offline, Séries de Contingência e Sincronização

Este documento apresenta a infraestrutura de alta disponibilidade desenvolvida para garantir que o ERP da **AmaTec** permaneça 100% operacional mesmo em cenários de quebra total de internet ou instabilidade de rede em Angola, em total conformidade com o Decreto Presidencial n.º 312/18.

---

## 🔌 1. Desafio de Disponibilidade de Rede em Luanda

Instabilidades de ligação à internet são comuns. No entanto, de acordo com o Regulamento de Faturação Eletrónica da AGT:
* O faturamento comercial não pode parar por falta de rede.
* Faturas emitidas sem internet devem utilizar obrigatoriamente uma **série exclusiva de contingência** identificada pela sigla **`CO`**.
* Todas as faturas emitidas de forma offline devem ser transmitidas e sincronizadas com o servidor central assim que a rede de internet for restaurada.

---

## 🗃️ 2. Arquitetura da Fila de Espera Offline (IndexedDB)

Para gerir faturas de contingência locais de forma resiliente, implementámos o módulo `/src/lib/agt/offlineQueue.ts` sobre a base de dados transacional integrada no browser **IndexedDB**:

```
[Sem Conexão Internet]
      │
      ▼
Gerar Fatura Offline
      │
      ├── Atribuir Série: FT CO 2026/XXXX (Contingência)
      ├── Assinar localmente (Assinatura Offline)
      └── Guardar no IndexedDB local (offlineQueue)
            │
            ▼ [Internet Restaurada]
      Sincronizador Automático
            │
            ├── Ler faturas locais por ordem cronológica (FIFO)
            ├── Enviar cada fatura para validação e gravação no servidor
            ├── Incrementar RetryCount com Backoff Exponencial se falhar
            └── Eliminar com sucesso da fila local após gravação no Firestore
```

---

## 🔄 3. Regras e Transições das Séries de Contingência

O sistema transita autonomamente entre modos de faturamento seguindo regras estritas:

1. **Série Normal (Online)**:
   * Formato: `FR AMAT2026/{number}` (Fatura-Recibo) ou `FT AMAT2026/{number}` (Fatura).
   * Gerada diretamente no servidor com transações Firestore.

2. **Série de Contingência (Offline)**:
   * Formato: `FT CO_2026/{number}` (Fatura de Contingência).
   * Gerada localmente através de numeração incremental calculada pelo IndexedDB com base no histórico local para prevenir colisões.

3. **Mecanismo de Retentativas Inteligentes (Exponential Backoff)**:
   Caso o servidor esteja indisponível, o motor de sincronização aplica uma escala de tempo progressiva de retentativa para evitar sobrecarregar o tráfego da rede móvel do utilizador:
   * Retentativa 1: 5 minutos
   * Retentativa 2: 10 minutos
   * Retentativa 3: 20 minutos
   * Retentativa 4: Tentativa manual disponível via interface do Dashboard de Compliance.

---

## 🔬 4. Testes do Fluxo Offline (Fase 5)

A suite de testes `/src/test/agt_fase5.test.ts` valida toda a resiliência do módulo offline:
* **Teste 1**: Confirma que, ao cortar a ligação à internet simulada, o ERP emite instantaneamente faturas na série especial de contingência `FT CO_2026/0001` sem interromper a operação de venda.
* **Teste 2**: Verifica a persistência segura de dados na base de dados IndexedDB em modo offline.
* **Teste 3**: Valida que, após repor a ligação de internet, o motor de sincronização recolhe as faturas locais de contingência e as transmite para o Firestore central de forma sequencial.
* **Teste 4**: Testa o motor de retentativas automáticas perante instabilidade persistente de rede (comportamento de Backoff Exponencial e limite de erros).
* **Teste 5**: Garante que o histórico da cadeia criptográfica de faturas não é corrompido durante a sincronização retroativa de faturas offline.
