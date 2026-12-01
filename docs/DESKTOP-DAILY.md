# Daily no Desktop — biblioteca 0.2.2-go

A Daily agora reconhece a conexão salva pelo Relay em `personal-hub.desktop.v1`, mantendo fallback para a chave legada `personal-paperwork.desktop.v1`. Isso permite abrir/criar a Daily localmente e ativa as verificações de sincronização antes de reconciliar tarefas. Backend inalterado.

Após atualizar a biblioteca, aguarde a sincronização da Library e recarregue o cliente. Se persistir uma falha, registre a mensagem exata e o comando: esta correção não comprova o funcionamento no aplicativo Desktop real nem resolve todos os erros de conexão.

Regressão em `tests/desktop-daily.mts`, usando o interpretador oficial SilverBullet 2.11.1 (commit 1340f7369e782a9c99e898de75cd588051fdb7cd). Execute com Node/tsx e as dependências do runtime disponíveis junto ao checkout:

```sh
node --import /caminho/node_modules/tsx/dist/loader.mjs tests/desktop-daily.mts /caminho/silverbullet-2.11.1
```

Cobre reconhecimento da conexão Relay, abertura sem requisição remota, criação local, proteção contra sobrescrita em falha de leitura, bloqueio de reconciliação divergente e abertura web. Serviços de rede e editor são simulados; o interpretador é real.
