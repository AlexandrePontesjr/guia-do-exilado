# Privacy policy / Política de privacidade

This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it.

The only network access the program does on its own is (1) a read of one small public JSON file in this GitHub repository for the stream-status badge (can be turned off in Settings) and (2) the update check (enabled by default, can be turned off in Settings → Updates): it reads the latest release information of this repository from the GitHub API and, when the user clicks **Update now**, downloads the new release from GitHub. Links (wiki, poe2db, Craft of Exile) are opened in the user's browser only when the user clicks them.

Price check also does a warm-up 4 s after start (and when Settings is opened) that downloads the trade site's public data lists and the current prices; no item or personal data is sent. Price check (Settings → Price, can be turned off): when the user presses the price key, the item's search filters (stats, base type, level) are sent to the GGG trade website, and prices are read from poe.ninja. The item text itself, account names, the game log and any personal data are never sent. Item icons are loaded from web.poecdn.com.

O programa não envia dados a lugar nenhum. O único acesso à rede feito sozinho é a leitura de um JSON público deste repositório (selo da live, sempre ativo) e a checagem de atualização no GitHub; os links só abrem quando o usuário clica.
A checagem de preço também faz um "aquecimento" 4 s depois de abrir o app (e ao abrir Configurações): baixa as listas públicas do site de trade e os preços atuais, sem enviar item nem dado pessoal. Checagem de preço (Configurações → Preço, pode ser desligada): ao apertar a tecla de preço, os **filtros de busca do item** (modificadores, base, nível) são enviados ao site de trade da GGG, e os preços são lidos do poe.ninja. O texto do item, nomes de conta, o log do jogo e dados pessoais **não** são enviados. Os ícones vêm de web.poecdn.com.


## What the program does / O que o programa faz

A Path of Exile 2 companion (campaign act tracker, item/map info and search strings). It reads the game's `Client.txt` log, the clipboard and which window is in the foreground. It does not read game memory, inject code or capture the screen. See [SEGURANCA.md](SEGURANCA.md).
