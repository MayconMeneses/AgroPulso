import { h, openSheet, say } from './ui.js';

// Enviar um arquivo pelo menu de compartilhar do aparelho (WhatsApp, e-mail...). Só aparece onde o navegador aceita arquivos.
export function canShareFiles() {
  try { return navigator.canShare?.({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] }) === true; } catch { return false; }
}

// Devolve true só se a pessoa concluiu o envio. O navegador exige um toque recente: se o arquivo demorou a ficar pronto, pede outro toque.
export async function shareFile(name, bytes, mime) {
  const data = { files: [new File([bytes], name, { type: mime })], title: 'AgroPulso' };
  const send = async () => {
    try { await navigator.share(data); return true; } catch (e) {
      if (e?.name === 'AbortError') { say('Envio cancelado. Nada foi enviado.'); return false; }
      throw e;
    }
  };
  try { return await send(); } catch (e) {
    if (e?.name !== 'NotAllowedError') throw e;
  }
  return new Promise((resolve) => {
    openSheet('Arquivo pronto', (close) => h('div', {}, h('p', {}, 'O arquivo está pronto. Toque para escolher para onde enviar.'),
      h('button', { class: 'btn primary', type: 'button', onclick: async () => {
        let sent = false;
        try { sent = await send(); } catch (e) { console.error(e); say('Este aparelho não conseguiu compartilhar. Use o botão de baixar.', 'err'); }
        close(); resolve(sent);
      } }, 'Compartilhar')));
  });
}

// Segundo botão de um formulário: usa os mesmos campos, mas envia em vez de baixar. take() diz qual botão foi tocado e zera.
export function addShareButton(f, label) {
  let wanted = false;
  if (canShareFiles()) f.append(h('button', { class: 'btn', type: 'submit', onclick: () => { wanted = true; } }, label));
  return () => { const w = wanted; wanted = false; return w; };
}
