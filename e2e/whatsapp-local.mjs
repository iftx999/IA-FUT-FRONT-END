/**
 * WhatsApp da Meta de mentira para o ponta a ponta e o desenvolvimento local (nunca o real): aceita o envio
 * e guarda. GET /mensagens?para=<número> devolve o que chegou. O back-end aponta para cá com
 * WHATSAPP_URL=http://localhost:8092/v27.0.
 */
import { createServer } from 'node:http';

const PORTA = Number(process.env.WHATSAPP_LOCAL_PORTA ?? 8092);
const mensagens = [];

createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORTA}`);
  const enviar = (status, corpo) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(corpo));
  };
  if (req.method === 'POST' && url.pathname.endsWith('/messages')) {
    let corpo = '';
    req.on('data', (parte) => (corpo += parte));
    req.on('end', () => {
      const m = JSON.parse(corpo);
      const id = `wamid.local.${Date.now()}.${mensagens.length}`;
      mensagens.push({
        id,
        para: m.to,
        modelo: m.template.name,
        parametros: m.template.components[0].parameters.map((p) => p.text),
      });
      enviar(200, { messaging_product: 'whatsapp', messages: [{ id }] });
    });
    return;
  }
  if (url.pathname === '/mensagens') {
    const para = url.searchParams.get('para');
    return enviar(
      200,
      mensagens.filter((m) => m.para === para),
    );
  }
  enviar(url.pathname === '/saude' ? 200 : 404, {});
}).listen(PORTA);
