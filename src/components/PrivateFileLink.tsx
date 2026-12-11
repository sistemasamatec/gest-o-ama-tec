import React from "react";
import { extractStoragePathFromUrl, resolvePrivateFileUrl } from "../lib/fileStorage";

type Props = React.AnchorHTMLAttributes<HTMLAnchorElement>;

/**
 * Substituto direto de <a href={url}> para ficheiros privados guardados no Supabase.
 * Ao clicar, pede um link novo e curto ao servidor; se não for um link do Supabase,
 * ou se o pedido falhar, abre o link original como antes.
 */
export const PrivateFileLink: React.FC<Props> = ({ href, onClick, children, ...rest }) => {
  const handleClick = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || !href || !extractStoragePathFromUrl(href)) return;
    // Ctrl/Cmd/Shift/botão do meio: deixa o browser tratar (abre o link original)
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
    e.preventDefault();
    // Abre já a janela (dentro do clique) para o browser não a bloquear como pop-up
    const win = window.open("", "_blank");
    if (win) win.opener = null;
    const fresh = await resolvePrivateFileUrl(href);
    if (win) win.location.href = fresh;
    else window.open(fresh, "_blank", "noopener,noreferrer");
  };

  return (
    <a href={href} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
};

export default PrivateFileLink;
