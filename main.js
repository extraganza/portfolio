(() => {
  const cursor = document.querySelector(".cursor");
  const cursorHover = document.querySelector(".cursor-hover");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const desktopViewer = window.matchMedia("(min-width: 901px)");

  if (finePointer.matches && cursor && cursorHover) {
    document.body.classList.add("has-cursor");

    const moveCursor = (event) => {
      const transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
      cursor.style.transform = transform;
      cursorHover.style.transform = transform;
    };

    window.addEventListener("pointermove", moveCursor, { passive: true });

    const hoverables = document.querySelectorAll(
      "a, button, .work__media, .pair, .gallery figure, .about__portrait, .contact__portrait",
    );
    hoverables.forEach((node) => {
      node.addEventListener("pointerenter", () => {
        document.body.classList.add("is-hovering");
      });
      node.addEventListener("pointerleave", () => {
        document.body.classList.remove("is-hovering");
      });
    });

    finePointer.addEventListener("change", (event) => {
      if (!event.matches) {
        document.body.classList.remove("has-cursor", "is-hovering");
      }
    });
  }

  const revealVisible = (root = document) => {
    root.querySelectorAll(".reveal").forEach((node) => {
      node.classList.add("is-visible");
    });
  };

  const pages = Array.from(document.querySelectorAll(".page"));
  const prevBtn = document.querySelector(".viewer-arrow--prev");
  const nextBtn = document.querySelector(".viewer-arrow--next");
  let index = Math.max(
    0,
    pages.findIndex((page) => page.classList.contains("is-active")),
  );
  let locked = false;
  let wheelCarry = 0;
  let touchStartY = 0;

  const getScroll = (page) => page.querySelector(".page__scroll") || page;

  const canScroll = (page, direction) => {
    const scroller = getScroll(page);
    if (!scroller) return false;
    const max = scroller.scrollHeight - scroller.clientHeight;
    if (max <= 2) return false;
    if (direction > 0) return scroller.scrollTop < max - 2;
    return scroller.scrollTop > 2;
  };

  const wheelDeltaY = (event, scroller) => {
    let dy = event.deltaY;
    if (event.deltaMode === 1) dy *= 16;
    if (event.deltaMode === 2) dy *= scroller.clientHeight || window.innerHeight;
    return dy;
  };

  const clearTransitionClasses = () => {
    pages.forEach((page) => {
      page.classList.remove(
        "is-active",
        "is-under",
        "is-leaving",
        "is-leaving-up",
        "is-leaving-down",
      );
    });
  };

  const showActiveOnly = () => {
    clearTransitionClasses();
    pages[index]?.classList.add("is-active");
    if (prevBtn) prevBtn.disabled = index <= 0;
    if (nextBtn) nextBtn.disabled = index >= pages.length - 1;
  };

  const goTo = (nextIndex, { instant = false } = {}) => {
    if (!desktopViewer.matches) {
      const target = pages[nextIndex];
      if (target) {
        target.scrollIntoView({ behavior: instant ? "auto" : "smooth" });
      }
      index = nextIndex;
      return;
    }

    if (
      locked ||
      nextIndex < 0 ||
      nextIndex >= pages.length ||
      nextIndex === index
    ) {
      return;
    }

    const current = pages[index];
    const next = pages[nextIndex];
    const goingDown = nextIndex > index;

    locked = true;
    wheelCarry = 0;

    const scroller = getScroll(next);
    if (scroller) {
      scroller.scrollTop = goingDown
        ? 0
        : Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    }
    revealVisible(next);

    if (instant) {
      index = nextIndex;
      showActiveOnly();
      locked = false;
      if (next.id) history.replaceState(null, "", `#${next.id}`);
      return;
    }

    // Next page already sits underneath; current slides away with shadow.
    clearTransitionClasses();
    next.classList.add("is-under");
    current.classList.add("is-active", "is-leaving");
    // force reflow so transition starts from the current position
    void current.offsetWidth;
    current.classList.add(goingDown ? "is-leaving-up" : "is-leaving-down");

    window.setTimeout(() => {
      index = nextIndex;
      showActiveOnly();
      locked = false;
      if (next.id) history.replaceState(null, "", `#${next.id}`);
    }, 560);
  };

  const goBy = (delta) => {
    goTo(index + delta);
  };

  const onWheel = (event) => {
    if (!desktopViewer.matches) return;
    if (locked) {
      event.preventDefault();
      return;
    }

    const page = pages[index];
    const scroller = getScroll(page);
    const dy = wheelDeltaY(event, scroller);
    const direction = Math.sign(dy);
    if (!direction) return;

    // Always own the wheel on desktop: browsers latch native scroll to the
    // previous .page__scroll until the pointer moves at least 1px.
    event.preventDefault();

    if (canScroll(page, direction)) {
      wheelCarry = 0;
      scroller.scrollTop += dy;
      return;
    }

    wheelCarry += dy;
    if (Math.abs(wheelCarry) < 36) return;
    goBy(direction > 0 ? 1 : -1);
  };

  const onTouchStart = (event) => {
    if (!desktopViewer.matches || !event.touches[0]) return;
    touchStartY = event.touches[0].clientY;
  };

  const onTouchMove = (event) => {
    if (!desktopViewer.matches || locked || !event.touches[0]) return;
    const delta = touchStartY - event.touches[0].clientY;
    if (Math.abs(delta) < 28) return;
    const direction = Math.sign(delta);
    const page = pages[index];
    if (canScroll(page, direction)) return;
    event.preventDefault();
    goBy(direction > 0 ? 1 : -1);
  };

  const syncFromHash = ({ instant = true } = {}) => {
    const hash = window.location.hash.replace("#", "");
    if (!hash) {
      showActiveOnly();
      revealVisible(pages[index] || document);
      return;
    }
    const targetIndex = pages.findIndex((page) => page.id === hash);
    if (targetIndex >= 0) {
      if (targetIndex === index) {
        showActiveOnly();
        revealVisible(pages[index]);
        return;
      }
      goTo(targetIndex, { instant });
    }
  };

  document.addEventListener(
    "click",
    (event) => {
      const link = event.target.closest('a[href^="#"]');
      if (!link) return;
      const id = link.getAttribute("href").slice(1);
      const targetIndex = pages.findIndex((page) => page.id === id);
      if (targetIndex < 0) return;
      event.preventDefault();
      goTo(targetIndex);
    },
    true,
  );

  window.addEventListener("keydown", (event) => {
    if (!desktopViewer.matches || locked) return;
    if (["ArrowDown", "PageDown", " "].includes(event.key)) {
      event.preventDefault();
      goBy(1);
    }
    if (["ArrowUp", "PageUp"].includes(event.key)) {
      event.preventDefault();
      goBy(-1);
    }
  });

  if (prevBtn) prevBtn.addEventListener("click", () => goBy(-1));
  if (nextBtn) nextBtn.addEventListener("click", () => goBy(1));

  window.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("touchstart", onTouchStart, { passive: true });
  window.addEventListener("touchmove", onTouchMove, { passive: false });
  window.addEventListener("hashchange", () => syncFromHash({ instant: false }));

  desktopViewer.addEventListener("change", () => {
    locked = false;
    showActiveOnly();
    if (!desktopViewer.matches) {
      revealVisible(document);
      pages.forEach((page) => {
        page.style.display = "";
      });
    } else {
      revealVisible(pages[index] || document);
    }
  });

  showActiveOnly();
  syncFromHash({ instant: true });
  if (!desktopViewer.matches) {
    revealVisible(document);
  }
})();
