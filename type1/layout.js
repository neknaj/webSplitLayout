// https://github.com/neknaj/webSplitLayout

function setResizer(container, node, callback=()=>{}) {
    const panes = Array.from(container.querySelectorAll(":scope > .resizer_content"));
    const vertical = container.dataset.type === "v";
    const axis = vertical ? "clientY" : "clientX";
    const size = vertical ? "height" : "width";
    const sum = values => values.reduce((total, value) => total + value, 0);
    const apply = proportions => {
        node[1] = proportions;
        container.dataset.proportion = proportions.join(":");
        panes.forEach((pane, i) => pane.style.flexBasis = `${proportions[i]}%`);
    };
    const weights = container.dataset.proportion.split(":").map(Number);
    const total = sum(weights);
    apply(weights.map(weight => weight * 100 / total));

    let activePointer = null;
    container.querySelectorAll(":scope > .resizer_splitter").forEach((splitter, i) => {
        splitter.addEventListener("pointerdown", down => {
            if (activePointer !== null || down.button !== 0) return;
            const available = sum(panes.map(pane => pane.getBoundingClientRect()[size]));
            if (available <= 0) return;
            const initial = node[1].slice();
            const minimum = Math.min(100 / available, ...initial);
            const move = event => {
                if (event.pointerId !== activePointer) return;
                const delta = (event[axis] - down[axis]) * 100 / available;
                const next = initial.slice();
                const growing = delta > 0 ? i : i + 1;
                const shrinking = delta > 0 ? i + 1 : i;
                const distance = Math.abs(delta);
                const local = Math.min(distance, initial[shrinking] - minimum);
                next[shrinking] -= local;
                next[growing] += local;

                // Once the adjacent pane reaches its minimum, share the
                // remaining movement across the panes on the shrinking side.
                if (distance > local) {
                    const start = delta > 0 ? i + 2 : 0;
                    const end = delta > 0 ? next.length : i;
                    const room = sum(next.slice(start, end).map(value => value - minimum));
                    if (room > 0) {
                        const extra = Math.min(distance - local, room);
                        for (let j = start; j < end; j++) {
                            next[j] -= (next[j] - minimum) * extra / room;
                        }
                        next[growing] += extra;
                    }
                }
                apply(next);
                callback();
                container.dispatchEvent(new CustomEvent("resize"));
            };
            const finish = event => {
                if (event.pointerId !== activePointer) return;
                activePointer = null;
                splitter.removeEventListener("pointermove", move);
                for (const name of endEvents) splitter.removeEventListener(name, finish);
                container.dispatchEvent(new CustomEvent("resizeend"));
            };
            const endEvents = ["pointerup", "pointercancel", "lostpointercapture"];
            splitter.setPointerCapture(down.pointerId);
            activePointer = down.pointerId;
            splitter.addEventListener("pointermove", move);
            for (const name of endEvents) splitter.addEventListener(name, finish);
            container.dispatchEvent(new CustomEvent("resizestart"));
        });
    });
    return container;
}

function layoutroot(layoutroot) {
    layoutroot.classList.add("layout_root");
}
function initlayout(elm,layout,contents) {
    elm.classList.add("layout_root");
    elm.replaceChildren(makeLayoutDOM(layout,"splitlayout",contents));
    elm.dispatchEvent(new CustomEvent("doneinitlayout"));
}
function makeLayoutDOM(node,pid,contents) {
    var children = [];
    for (const i in node[2]) {
        if (node[2]?.[i]?.[0]=="h"||node[2]?.[i]?.[0]=="v") {
            children.push(elm("div",{class:"resizer_content"},[makeLayoutDOM(node[2][i],`${pid}_${i}`,contents)]));
        }
        else if (node[2]?.[i]?.[0]=="c") {
            children.push(elm("div",{class:"resizer_content"},[contentarea(node[2][i][1],node[2][i],contents)]));
        }
        else {
            node[2][i] = ["c","empty"]
            children.push(elm("div",{class:"resizer_content"},[contentarea(node[2][i][1],node[2][i],contents)]));
        }
        if (i<node[2].length-1) {
            children.push(elm("div",{class:"resizer_splitter"},[]));
        }
    }
    return setResizer(elm("div",{data:{proportion:node[1].join(":"),id:pid,type:node[0]},class:`resizer_container`},children),node);
}

const contentarea = (name,node,contents)=>{
    return elm("div",{class:"layoutcontentarea"},[
        elm("div",{class:"layoutcontent"},[contents[name]()]),
    ])
}
