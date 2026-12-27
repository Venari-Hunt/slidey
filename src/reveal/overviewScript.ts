// Runs inside the deck page when it's shown in the slide overview panel
// (0.19.0): the deck is loaded in print layout (`?print-pdf`, one page per
// slide, fragments not split) with `slidey-overview` in the query. The script
// lays the pages out as cards (picture, number, title; as many beside each
// other as fit), reports a click on a card to the panel as
// `{slidey: "overview-click", page}`, outlines the card the panel names in
// `{slidey: "overview-current", page}`, and takes the panel's own colors from
// `{slidey: "overview-colors", hover, text, muted, ring}` so the cards fit every
// Obsidian theme.
//
// Print layout flattens vertical stacks, so a page is only its position in
// the deck; the panel maps it to a note line with the same slide-start list
// the preview's cursor sync uses (slides in note order).

export const OVERVIEW_QUERY =
    "print-pdf&pdfSeparateFragments=false&slidey-overview";

export const OVERVIEW_SCRIPT = `(function () {
    if (!/[?&]slidey-overview\\b/.test(location.search)) {
        return;
    }
    var current = -1;
    var pageWidth = 0;

    function pages() {
        return Array.prototype.slice.call(document.querySelectorAll(".pdf-page"));
    }

    // Every page at the width of its card.
    function scale() {
        pages().forEach(function (page) {
            var room = page.parentElement.clientWidth;
            if (pageWidth > 0 && room > 0) {
                page.style.zoom = String(room / pageWidth);
            }
        });
    }

    function titleOf(page) {
        var copy = page.querySelector("section").cloneNode(true);
        Array.prototype.forEach.call(copy.querySelectorAll("aside, script, style, svg"), function (x) {
            x.remove();
        });
        var from = copy.querySelector("h1, h2, h3, h4") || copy;
        return from.textContent.replace(/\\s+/g, " ").trim().slice(0, 80);
    }

    function card(page, i) {
        var box = document.createElement("div");
        var frame = document.createElement("div");
        var name = document.createElement("div");
        var number = document.createElement("b");
        var title = document.createElement("span");
        box.className = "slidey-card";
        frame.className = "slidey-card-frame";
        name.className = "slidey-card-name";
        number.textContent = String(i + 1);
        title.textContent = titleOf(page);
        box.tabIndex = 0;
        box.setAttribute("role", "button");
        box.setAttribute("aria-label", number.textContent + ". " + title.textContent);
        page.parentNode.insertBefore(box, page);
        frame.appendChild(page);
        frame.inert = true;
        name.appendChild(number);
        name.appendChild(title);
        box.appendChild(frame);
        box.appendChild(name);
        function pick() {
            mark(i, false);
            window.parent.postMessage(JSON.stringify({ slidey: "overview-click", page: i }), "*");
        }
        box.addEventListener("click", pick);
        box.addEventListener("keydown", function (event) {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                event.stopPropagation();
                pick();
            }
        });
    }

    function mark(index, scroll) {
        current = index;
        var cards = document.querySelectorAll(".slidey-card");
        Array.prototype.forEach.call(cards, function (box, i) {
            box.classList.toggle("is-current", i === index);
            if (i === index) {
                box.setAttribute("aria-current", "true");
            } else {
                box.removeAttribute("aria-current");
            }
        });
        if (scroll && cards[index]) {
            var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
            cards[index].scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
        }
    }

    function setup() {
        // Print layout gives a page its width through the body; a page in a
        // card needs it of its own.
        pageWidth = document.body.offsetWidth;
        var style = document.createElement("style");
        style.textContent =
            "html,body{overflow-x:hidden!important;background:transparent!important}" +
            // Room kept for the scrollbar: a card never changes width when it shows.
            "html{scrollbar-gutter:stable;scrollbar-width:thin;scrollbar-color:var(--card-muted) transparent}" +
            "body{width:auto!important;height:auto!important}" +
            "html.reveal-print .reveal .slides .pdf-page{width:" + pageWidth + "px}" +
            "html{--card-hover:#232328;--card-text:#ece9e2;--card-muted:#a3a09a;--card-ring:#e0b84c}" +
            "html.reveal-print .reveal .slides{display:grid!important;" +
            "grid-template-columns:repeat(auto-fill,minmax(min(200px,100%),1fr));gap:12px;" +
            "padding:16px!important;box-sizing:border-box}" +
            ".slidey-card{display:flex;flex-direction:column;gap:6px;min-width:0;padding:8px;" +
            "border-radius:12px;cursor:pointer;text-align:left;transition:background 120ms cubic-bezier(.2,.8,.2,1)}" +
            ".slidey-card:hover,.slidey-card.is-current{background:var(--card-hover)}" +
            ".slidey-card.is-current{outline:2px solid var(--card-ring);outline-offset:-2px}" +
            ".slidey-card:focus-visible{outline:2px solid var(--card-text);outline-offset:-2px}" +
            ".slidey-card-frame{overflow:hidden;border-radius:8px}" +
            ".slidey-card-name{display:flex;gap:8px;font:400 12px/16px ui-sans-serif,system-ui,sans-serif;" +
            "letter-spacing:normal;text-transform:none;color:var(--card-muted)}" +
            ".slidey-card-name b{color:var(--card-text);font-weight:600;font-variant-numeric:tabular-nums}" +
            ".slidey-card-name span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}";
        document.head.appendChild(style);
        pages().forEach(card);
        scale();
        if (current >= 0) {
            mark(current, true);
        }
        window.parent.postMessage(JSON.stringify({ slidey: "overview-ready", pages: pages().length }), "*");
    }

    window.addEventListener("resize", scale);
    window.addEventListener("message", function (event) {
        var data;
        try {
            data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        } catch (e) {
            return;
        }
        if (data && data.slidey === "overview-current" && typeof data.page === "number") {
            mark(data.page, true);
        } else if (data && data.slidey === "overview-colors") {
            ["hover", "text", "muted", "ring"].forEach(function (k) {
                if (typeof data[k] === "string" && data[k]) {
                    document.documentElement.style.setProperty("--card-" + k, data[k]);
                }
            });
        }
    });
    if (pages().length) {
        setup();
    } else {
        Reveal.on("pdf-ready", setup);
    }
})();`;
