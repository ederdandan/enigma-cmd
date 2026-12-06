# CMD-ZERO — Enigmas no Terminal

Jogo de enigmas num terminal simulado. São 60 fases em 4 níveis (Fácil, Médio, Difícil e Mago), e nenhuma repete a lógica de outra: cada fase ensina pelo menos um comando ou conceito novo de Windows, Linux ou macOS.

**Jogar:** https://ederdandan.github.io/enigma-cmd/

## Como funciona

- **Uma ideia nova por fase.** 63 conceitos ao longo do jogo:
  - arquivos ocultos, aspas, coringas `*`, links, `find`, `tar`, `unzip`, `chmod`, `file`, `strings`, `md5sum`, `du`
  - texto: `grep -i -v -c -E`, `tail`, `wc`, `sort -n`, `uniq -u`, `cut`, `tr`, `sed`, `awk`, `diff`/`fc`
  - sistema: `ps`/`tasklist`, `kill`/`taskkill`, processo pai (PPID), `crontab`, `PATH` e `which`, tempo Unix com `date`
  - rede simulada: `ping` e TTL, `nslookup` (apelido, DNS reverso, registro TXT), `traceroute`, `netstat`, `arp` (MAC clonado), `nmap`, `nc`, `curl` (`robots.txt`, `-I`), `ssh` e pivô entre servidores
  - cifras: ROT13, Morse, bases numéricas, César por força bruta, XOR com texto conhecido
- **Opções como no terminal real.** `cut -c1`, `grep -o -r -A`, `sort -k -t`, `tail -n +5`, `ps -fp`, `nmap -p -sV`, `curl -v`, `dig +short`… Opção que o jogo não tem dá o erro do terminal real (`opção inválida -- 'z'`) e lista as que funcionam. `<comando> --help` (no Windows, `/?`) mostra essas opções.
- **`help` mostra o manual da fase.** O topo explica o comando novo (sintaxe e exemplo genérico, sem a resposta). `man <comando>` mostra o manual de qualquer comando.
- **Curva de dificuldade.** O Fácil usa um conceito por vez. O Médio combina o novo com um que já apareceu. Difícil e Mago encadeiam vários, até a fase final, que junta tudo.
- **Terminal clássico (Menu > Aparência).** Você digita direto no terminal, como num terminal comum, e a resposta também: `PALAVRA-123` + Enter. Resposta errada dá "Comando inválido" e conta como tentativa. Um comando digitado errado (ex: `lss`) não conta.
- A fase 1 é um tutorial guiado. Os botões acima da barra executam os comandos.
- Cada jogador recebe uma semente própria, então as respostas mudam de pessoa para pessoa.
- Estrelas, moedas, dicas, conquistas e uma história em 4 capítulos.
- Funciona offline e pode ser instalado como app (PWA).
- O progresso fica no navegador. Use Menu > Exportar para guardar uma cópia.

## Estrutura

```
index.html              página
css/style.css           estilos e temas
js/levels.js            as 60 fases e o manual de cada conceito
js/story.js             narrativa
js/audio.js             sons (Web Audio)
js/app.js               terminal simulado, interface e progresso
sw.js                   cache offline
manifest.webmanifest    app instalável
icons/                  ícones
tests/                  testes
```

## Rodar localmente

```
python -m http.server 8765
```

Abra http://localhost:8765/. O `index.html` também abre direto do arquivo, mas sem o modo offline.

## Testes

- `npm test` valida as fases em 2000 sementes. Falha se:
  - algum tipo de fase se repetir;
  - alguma fase não ensinar um conceito inédito;
  - algum conceito ficar sem manual;
  - houver resposta repetida ou dica que entregue a resposta;
  - a curva de dificuldade não subir.
- `tests/e2e.html` (servido por http) joga as 60 fases usando só o que o terminal mostra. Com `?alt`, joga trocando os modos Windows e Linux.
- `tests/options.html` (servido por http) monta uma máquina conhecida e confere a saída exata de cada opção dos comandos.
- `tests/perf.html` (servido por http) mede a performance.

## Publicar uma versão nova

Mude `CACHE` em `sw.js` (ex: `cmd-zero-v9`) para os jogadores receberem a atualização. Se os enigmas mudarem, aumente `LEVELS_VERSION` em `js/app.js`: isso zera o progresso e mantém o perfil.

Modo dev: adicione `?dev=1` à URL e segure o logo para ver a resposta da fase.
