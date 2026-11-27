import { auth } from "../../firebase";

export class SaftDownloader {
  async downloadSaft(period: string): Promise<{
    xml: string;
    fileName: string;
    statistics?: {
      totalInvoices: number;
      totalAmount: number;
      totalTax: number;
    };
  }> {
    const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;
    const response = await fetch(`/api/agt/saft/${period}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || "Failed to download SAFT");
    }

    const data = await response.json();

    if (!data.isValid) {
      throw new Error(
        `SAF-T inválido: ${(data.validationErrors || []).join(", ")}`
      );
    }

    const fileName = `SAFT-${period}-${data.hash.substring(0, 8)}.xml`;

    return {
      xml: data.xml,
      fileName,
      statistics: data.statistics,
    };
  }

  downloadFileToUser(xml: string, fileName: string): void {
    const element = document.createElement("a");
    element.setAttribute(
      "href",
      "data:text/xml;charset=utf-8," + encodeURIComponent(xml)
    );
    element.setAttribute("download", fileName);
    element.style.display = "none";
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  }
}
