# JARVIS Mobile — PWA para Android 9+

Interface móvel em português para conversar com um servidor OpenJarvis. O PWA não executa o modelo de IA no celular: ele encaminha as mensagens ao servidor por meio de um proxy Node.js, mantendo eventual chave de API no servidor.

## O que está incluído

- Interface responsiva com tema clássico azul/ciano.
- PWA instalável e cache da interface.
- Chat por texto.
- Ditado por voz com Web Speech API, quando suportado pelo navegador.
- Respostas faladas com SpeechSynthesis, quando suportado.
- Proxy `/api/chat` para `POST /v1/chat/completions` do OpenJarvis.
- Verificação `/api/health`.
- A chave opcional do OpenJarvis fica no ambiente do servidor, não no navegador.

## Arquitetura

Android/Chrome → HTTPS → este app Node.js → servidor OpenJarvis `/v1/chat/completions` → motor/modelo de inferência.

**Importante:** este projeto não hospeda o OpenJarvis nem instala um modelo de IA. Você precisa ter um servidor OpenJarvis publicado e um motor de inferência/modelo configurado. O servidor OpenJarvis precisa estar acessível pela internet via HTTPS.

## Executar localmente para teste

Requer Node.js 18 ou superior:

```bash
npm start
```

Abra `http://localhost:3000`. Sem `OPENJARVIS_BASE_URL`, a interface abre, mas o chat informa que o servidor ainda não foi configurado.

## Publicar o PWA

Você pode publicar este projeto em um serviço que execute Node.js ou Docker. Configure as variáveis de ambiente no painel do serviço:

- `OPENJARVIS_BASE_URL`: URL base HTTPS do servidor OpenJarvis, por exemplo `https://jarvis-api.seudominio.com`.
- `OPENJARVIS_API_KEY`: chave de autenticação, se o servidor exigir. Nunca coloque essa chave em `public/app.js`.
- `OPENJARVIS_MODEL`: nome de um modelo existente e disponível no endpoint OpenJarvis.
- `PORT`: normalmente definido automaticamente pela plataforma.

O proxy adiciona `/v1/chat/completions` ao endereço base. Não inclua `/v1` no valor de `OPENJARVIS_BASE_URL`.

### Render / Docker

1. Crie um repositório Git e envie os arquivos deste projeto.
2. No Render, crie um serviço Web usando Docker.
3. Defina as variáveis acima em Environment.
4. Publique e abra a URL HTTPS gerada.
5. Teste `https://SUA-URL/api/health`. O campo `configured` deve ser `true`.

A implantação do PWA e a hospedagem do OpenJarvis são duas partes distintas. Um serviço web para o PWA não fornece automaticamente CPU/GPU, Ollama ou modelo para o OpenJarvis.

## Preparar o servidor OpenJarvis

Consulte a documentação oficial atual:
- API Server: https://github.com/open-jarvis/OpenJarvis/blob/main/docs/deployment/api-server.md
- Docker: https://github.com/open-jarvis/OpenJarvis/blob/main/docs/deployment/docker.md
- Instalação e engines: https://github.com/open-jarvis/OpenJarvis/blob/main/docs/getting-started/installation.md

O servidor OpenJarvis deve responder em:
- `GET /health`
- `POST /v1/chat/completions`

Teste primeiro o servidor OpenJarvis e confirme o nome do modelo disponível. Depois configure a URL base e o modelo no serviço JARVIS Mobile.

## Instalar no LG K40S (Android 9)

1. Abra a URL HTTPS publicada no Google Chrome do celular.
2. Aguarde a interface carregar.
3. Abra o menu ⋮ do Chrome.
4. Escolha **Adicionar à tela inicial** ou **Instalar app**, se aparecer.
5. Confirme. O ícone JARVIS aparecerá na tela inicial.
6. Abra pelo ícone e permita o microfone quando o navegador solicitar.

O ditado depende de o navegador oferecer `SpeechRecognition`/`webkitSpeechRecognition` e pode precisar de internet. A síntese de voz usa o mecanismo de fala do navegador/Android. Se os controles de voz não funcionarem no navegador instalado, teste no Chrome atualizado e use o teclado como alternativa.

## Segurança e limitações

- Use HTTPS. Microfone e recursos PWA exigem contexto seguro (localhost é exceção para desenvolvimento).
- Não exponha `OPENJARVIS_API_KEY` no frontend.
- Este exemplo não implementa login de usuário, quotas, rate limiting ou proteção contra abuso. Antes de disponibilizar publicamente, coloque autenticação e limites no proxy.
- Não armazena o histórico em servidor; a conversa fica apenas na memória da página e é apagada ao limpar/recarregar.
- A interface pode abrir offline após o primeiro carregamento, mas conversar com a IA exige internet e o servidor ativo.
- Não há palavra de ativação contínua ("Oi, Jarvis") nem operação de microfone em segundo plano. Navegadores móveis restringem isso; seria necessário um app Android nativo com permissões e serviço apropriados.
- Não compartilhe chaves de API no chat, em capturas de tela ou no repositório Git.

## Estrutura

```text
jarvis-mobile/
├── server.js
├── package.json
├── Dockerfile
├── .env.example
├── README.md
└── public/
    ├── index.html
    ├── styles.css
    ├── app.js
    ├── manifest.webmanifest
    ├── service-worker.js
    └── icon.svg
```
