import { currentLang } from "../domain/strings";

const PT = {
    title: "O que deu errado?",
    hint: "Uma linha basta. Ideias também são bem-vindas.",
    close: "Fechar",
    send: "Enviar",
    sending: "Enviando…",
    pic: "Aponte o problema na imagem",
    point: "Clique na imagem para apontar o problema.",
    marked: "Marcado. Clique em outro lugar para mover.",
    leave: "Tirar a imagem",
    back: "Pôr a imagem de volta",
    what: "O que vai junto",
    where: "Onde",
    log: "Registro de erros",
    lines: (n: number) =>
        `${n === 1 ? "A última linha" : `As últimas ${n} linhas`}, sem nomes nem pastas`,
    on: " no ",
    write: "Escreva algumas palavras antes.",
    done: "Enviado, obrigado",
    doneText: "Lemos todos. Quando for resolvido, aparece nas novidades.",
    later: "Salvo",
    laterText: "Não deu para enviar agora. Vai sozinho mais tarde.",
    refused: "Não deu para enviar este. Tente com menos palavras.",
};

/** The form speaks English by itself. */
export const bugTexts = (): Record<string, unknown> =>
    currentLang() === "pt-BR" ? PT : {};
