// The application network has no external route. Only this fixed TCP forwarder
// joins the host-facing network; it loads no application code or credentials.
import net from 'node:net';
for (const [port, host, targetPort] of [[3000, 'web', 3000], [5000, 's3', 5000], [8025, 'smtp', 8025], [5432, 'postgres', 5432]]) {
  net.createServer(client => {
    const upstream = net.connect({ host, port: targetPort });
    client.pipe(upstream).pipe(client);
    client.on('error', () => upstream.destroy());
    upstream.on('error', () => client.destroy());
    client.on('close', () => upstream.destroy());
    upstream.on('close', () => client.destroy());
  }).listen(port, '0.0.0.0');
}
