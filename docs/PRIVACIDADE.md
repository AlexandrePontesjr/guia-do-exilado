# Privacy policy / Política de privacidade

This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it.

The only network access the program does on its own is (1) a read of one small public JSON file in this GitHub repository for the stream-status badge (can be turned off in Settings) and (2) the update check (enabled by default, can be turned off in Settings → Updates): it reads the latest release information of this repository from the GitHub API and, when the user clicks **Update now**, downloads the new release from GitHub. Links (wiki, poe2db, Craft of Exile) are opened in the user's browser only when the user clicks them.

O programa não envia dados a lugar nenhum. O único acesso à rede feito sozinho é a leitura de um JSON público deste repositório (selo da live; pode ser desligada em Configurações) e a checagem de atualização no GitHub; os links só abrem quando o usuário clica.

## What the program does / O que o programa faz

A Path of Exile 2 companion (campaign act tracker, item/map info and search strings). It reads the game's `Client.txt` log, the clipboard and which window is in the foreground. It does not read game memory, inject code or capture the screen. See [SEGURANCA.md](SEGURANCA.md).
