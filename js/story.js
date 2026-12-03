/* CMD-ZERO — narrativa.
 * Cada nível é um capítulo. "intro" aparece ao entrar na fase 1 do nível;
 * "beats" aparecem como transmissão depois de resolver a fase indicada.
 */
(function (root) {
  "use strict";
  root.CZStory = {
    facil: {
      chapter: "Capítulo 1 — O Estagiário",
      intro: "Você acaba de ser contratado como estagiário noturno na CMD-ZERO, uma empresa de segurança. Seu supervisor, ORION, deixou bilhetes no sistema. Siga as pistas.",
      beats: {
        5: "ORION: \"Bom trabalho. Notei acessos estranhos nos servidores esta semana. Continue de olho.\"",
        12: "ORION: \"Alguém está escondendo arquivos no sistema. Os nomes começam com ponto. Fique atento.\"",
        20: "ORION: \"Os registros mostram um codinome: SOMBRA. Não conte a ninguém.\"",
        30: "ORION: \"Você está pronto. Vou te dar acesso ao nível Médio. SOMBRA não pode saber.\""
      },
      outro: "Acesso Médio liberado. Os servidores internos agora estão ao seu alcance."
    },
    medio: {
      chapter: "Capítulo 2 — Os Servidores Internos",
      intro: "Nos servidores internos, as mensagens chegam cifradas. Alguém tenta apagar rastros. ORION sumiu do chat desde ontem.",
      beats: {
        5: "[TRANSMISSÃO INTERCEPTADA] \"...o estagiário está chegando perto. Apaguem os logs.\" — SOMBRA",
        12: "Uma mensagem antiga de ORION aparece: \"Se eu sumir, procure nos sinais de rádio.\"",
        20: "Os horários de acesso não batem. Alguém usa a conta de ORION de madrugada.",
        30: "Você recupera um backup: ORION foi trancado fora do próprio sistema. Hora de subir de nível."
      },
      outro: "Acesso Difícil liberado. Agora você entra na sala de criptografia."
    },
    dificil: {
      chapter: "Capítulo 3 — A Sala de Criptografia",
      intro: "A sala de criptografia guarda as chaves de toda a empresa. SOMBRA mudou as permissões. Só scripts certos rodam aqui.",
      beats: {
        5: "SOMBRA te encontrou: \"Você é curioso demais, estagiário. Pare agora.\"",
        12: "Uma trilha de arquivos ocultos aponta para uma conta de administrador fantasma.",
        20: "Você descobre: SOMBRA é um ex-funcionário que nunca teve o acesso removido.",
        30: "As chaves mestras estão no núcleo do sistema. Só um MAGO consegue entrar lá."
      },
      outro: "Acesso Mago liberado. O núcleo está aberto, e SOMBRA sabe que você está vindo."
    },
    mago: {
      chapter: "Capítulo 4 — O Núcleo",
      intro: "O núcleo é protegido por camadas de cifras: XOR, Base64, pastas ocultas dentro de pastas ocultas. É aqui que SOMBRA se esconde.",
      beats: {
        5: "SOMBRA: \"Ninguém nunca passou da segunda camada.\" Você acabou de passar.",
        12: "Você encontra ORION preso num loop de logins. Cada enigma resolvido afrouxa a prisão.",
        20: "Os registros de SOMBRA começam a se apagar sozinhos. Ele está em pânico.",
        30: "Última chave aceita. O acesso de SOMBRA foi revogado e ORION está livre: \"Obrigado, operador. A CMD-ZERO é sua.\""
      },
      outro: "FIM. Você salvou a CMD-ZERO. Agora você é uma lenda do terminal."
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
