# Relógio Virada 2027

Cronômetro regressivo em tela cheia feito para projeção em telão (16:9) no culto da virada. Criamos originalmente para o culto de Ano Novo da Igreja Batista Independente, mas o projeto está aberto e fácil de adaptar para qualquer igreja ou evento que queira usar.

Todo o sistema roda em um único container (Node.js + Express servindo o frontend em React compilado), sem depender de internet externa ou CDNs de fontes na hora do culto.

## Por que sincronizar com o servidor

Quem já operou projeção ao vivo sabe que o relógio do computador da mídia quase sempre está alguns segundos fora da hora oficial. Para não virar o ano adiantado ou atrasado, o frontend busca o horário oficial do servidor em `/api/time` usando o Algoritmo de Cristian:

- Ao abrir a página, faz 5 requisições seguidas e escolhe a amostra com menor tempo de resposta (RTT).
- Calcula a diferença em relação ao `performance.now()` (relógio monotônico do navegador) e roda a contagem por `requestAnimationFrame`.
- Ressincroniza em segundo plano a cada 5 minutos e trava novas consultas quando falta menos de 1 minuto para evitar qualquer pulo na reta final.
- Se a internet da igreja cair no meio do culto, a contagem continua normalmente usando a última referência salva.

## Como funciona na tela

A apresentação passa por 4 fases automáticas conforme o horário se aproxima da meia-noite (`2027-01-01T00:00:00-03:00`):

1. **Contagem principal (mais de 1 minuto):** exibe o logo da igreja e cards com o tempo restante (`DIAS : HORAS : MINUTOS : SEGUNDOS`). Quando falta menos de 24 horas os dias somem, e abaixo de 1 hora ficam apenas `MINUTOS : SEGUNDOS`, sempre ajustando automaticamente entre singular e plural (`1 HORA`, `1 MINUTO`, `1 SEGUNDO`).
2. **Último minuto (60s até 11s):** entra um cronógrafo circular com 60 marcações e um arco contínuo acompanhando os segundos.
3. **Contagem final (10s até 1s):** o cronógrafo muda de azul para dourado, com um cometa dando uma volta completa por segundo e ondas de impacto na troca de cada número.
4. **Celebração (00:00:00):** fogos em canvas atrás da mensagem `FELIZ 2027!`, versículo de Apocalipse 21:5 e assinatura no rodapé.

## Atalhos de operador e ensaio

Você pode testar todas as transições antes do culto sem esperar a meia-noite:

- **URL de teste:** adicione `?test=15` (ou qualquer quantidade de segundos, como `?test=70` ou `?test=3665`) ao endereço para simular a contagem.
- **`T`:** inicia na hora uma contagem de teste a partir de 15 segundos.
- **`R`:** cancela o teste e volta para o horário oficial de Brasília.
- **`F`:** entra ou sai do modo tela cheia.
- **`H`:** abre ou fecha o painel técnico no canto inferior esquerdo (status de sincronização, latência RTT, diferença para o relógio do PC local e modo atual). Inicia oculto por padrão.

O cursor do mouse some sozinho após 3 segundos parado, e a página tenta ativar o Wake Lock do navegador para evitar que o notebook suspenda a tela durante o culto.

## Personalizando para outra igreja

- **Trocar o logo:** substitua o arquivo `client/public/logo.png` (de preferência um PNG com fundo transparente e pelo menos 600x600 px) e faça um novo build.
- **Mudar o nome da igreja:** atualize o texto de rodapé em `client/src/components/CountdownDisplay.tsx`, `MinuteCountdown.tsx`, `FinalCountdown.tsx` e `CelebrationView.tsx`, além do título em `client/index.html`.
- **Mudar o ano ou horário alvo:** ajuste a constante `TARGET_TIMESTAMP` em `client/src/hooks/useSyncedCountdown.ts`.

## Rodando com Docker (recomendado)

Na raiz do projeto:

```bash
docker compose up -d --build
```

A aplicação sobe na porta `3000` (`http://localhost:3000`). Se essa porta já estiver ocupada no seu servidor, troque apenas a primeira porta em `docker-compose.yml` (por exemplo, `"3027:3000"`).

Para conferir se está saudável:

```bash
docker ps
curl -i http://127.0.0.1:3000/api/health
curl -i http://127.0.0.1:3000/api/time
```

## Rodando localmente sem Docker

É necessário ter Node.js 20+ instalado:

```bash
cd client
npm install
npm run build

cd ../server
npm install
npm start
```

Depois acesse `http://localhost:3000`. Para desenvolver o frontend com recarregamento automático, rode `npm start` na pasta `server` e `npm run dev` na pasta `client` (o Vite já encaminha `/api` para a porta `3000`).

## Dicas para subir em produção (VM + domínio)

1. **Relógio do servidor sincronizado com o NTP.br:** o container herda o relógio do kernel do host Linux. Instale e configure o `chrony` apontando para os servidores do NTP.br (`a.st1.ntp.br`, `b.st1.ntp.br`, etc.) para garantir precisão.
2. **Proxy reverso sem cache em `/api/time`:** se você publicar atrás de Nginx, Traefik, Caddy ou Cloudflare, certifique-se de que `/api/time` nunca passe por cache. Exemplo para Nginx:

```nginx
location /api/time {
    proxy_pass http://127.0.0.1:3000;
    proxy_no_cache 1;
    proxy_cache_bypass 1;
    add_header Cache-Control "no-store";
}
```

3. **HTTPS:** publique em um domínio com SSL/TLS ativo. Além da segurança, a API de Wake Lock dos navegadores (que impede a tela do telão de desligar sozinha) só funciona em `https://` ou `localhost`.
