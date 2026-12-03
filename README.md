# CMD-ZERO — Enigmas no Terminal

Jogo de enigmas num terminal simulado. São 120 fases em 4 níveis (Fácil, Médio, Difícil e Mago) e 38 tipos de enigma. Cada fase ensina comandos de Windows, Linux e macOS.

**Jogar:** https://ederdandan.github.io/enigma-cmd/

## Como funciona

- Cada fase esconde a resposta em arquivos, pastas, variáveis de ambiente e textos cifrados (ROT13, César, Base64, hexadecimal, Morse, XOR).
- Rede simulada (tudo offline, nada sai do navegador): `ping`, `nslookup`, `nmap`, `nc`/`telnet`, `curl`/`wget`, `ssh usuario@host` com senha e sessão remota, e pivô entre servidores.
- Ferramentas de texto com pipes: `grep -v -n -c`, `head`, `tail`, `wc`, `sort`, `uniq -c`, `cut`. Exemplo: `grep FALHA auth.log | cut -d' ' -f7 | sort | uniq -c | sort -nr`.
- A dificuldade sobe dentro de cada nível e de um nível para o outro. As fases finais escondem os arquivos em pastas, pastas ocultas ou pastas ocultas uma dentro da outra.
- A fase 1 é um tutorial guiado. Não precisa saber programar: os botões acima da barra executam os comandos.
- Cada jogador recebe uma semente própria, então as respostas mudam de pessoa para pessoa.
- Estrelas, moedas, dicas, conquistas e uma história em 4 capítulos.
- Funciona offline e pode ser instalado como app (PWA).
- O progresso fica no navegador. Use Menu > Exportar para guardar uma cópia.

## Estrutura

```
index.html              página
css/style.css           estilos e temas
js/levels.js            geração das 120 fases
js/story.js             narrativa
js/audio.js             sons (Web Audio)
js/app.js               terminal, interface e progresso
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

- `npm test`: valida as fases em 2000 sementes (respostas únicas, tipos sem repetição, dicas que não entregam a resposta, curva de dificuldade subindo).
- `tests/e2e.html` (servido por http): joga as 120 fases usando só o que o terminal mostra.
- `tests/perf.html` (servido por http): mede a performance.

## Publicar uma versão nova

Mude `CACHE` em `sw.js` (ex: `cmd-zero-v5`) para os jogadores receberem a atualização. Se os enigmas mudarem, aumente `LEVELS_VERSION` em `js/app.js`: isso zera o progresso e mantém o perfil.

Modo dev: adicione `?dev=1` à URL e segure o logo para ver a resposta da fase.
