export function validateContingencySequence(
  contingencyInvoices: Array<{ invoiceNo?: string; invoiceNumber?: string; previousHash?: string }>
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  // Map invoices and validate prefix "FT CO"
  const invoicesWithNo = contingencyInvoices.map((inv, idx) => {
    const no = inv.invoiceNo || inv.invoiceNumber || "";
    if (!no.startsWith("FT CO")) {
      errors.push(`Invoice ${no || `#${idx}`} não é série CO`);
    }
    return {
      invoiceNo: no,
      previousHash: inv.previousHash || ""
    };
  });
  
  // Validar sequência contínua (sem gaps)
  const numbers = invoicesWithNo
    .map(inv => {
      const parts = inv.invoiceNo.split("/");
      return parseInt(parts[parts.length - 1] || "0", 10);
    })
    .filter(num => !isNaN(num))
    .sort((a, b) => a - b);
  
  for (let i = 1; i < numbers.length; i++) {
    if (numbers[i] !== numbers[i - 1] + 1) {
      errors.push(`Gap na sequência: esperado ${numbers[i - 1] + 1}, obtido ${numbers[i]}`);
    }
  }
  
  // Validar hash chain
  for (let i = 1; i < invoicesWithNo.length; i++) {
    if (!invoicesWithNo[i].previousHash) {
      errors.push(`Invoice na posição ${i} sem previousHash`);
    }
  }
  
  return {
    valid: errors.length === 0,
    errors,
  };
}
