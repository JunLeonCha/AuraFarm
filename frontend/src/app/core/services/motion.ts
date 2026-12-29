import { Injectable } from '@angular/core';
import type { JSAnimation } from 'animejs';

/** Animation d'interface optionnelle : tout le contenu reste visible sans son exécution. */
@Injectable({ providedIn: 'root' })
export class Motion {
  private readonly transitions = new WeakMap<
    HTMLElement,
    { generation: number; animation?: JSAnimation }
  >();

  mount(root: HTMLElement): () => void {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {};
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let disposed = false;
    let generation = 0;
    let stop = () => {};
    const start = async () => {
      const current = ++generation;
      stop();
      stop = () => {};
      if (disposed) return;
      if (preference.matches) {
        root.dataset['motion'] = 'reduced';
        return;
      }
      const { animate, createAnimatable, stagger } = await import('animejs');
      if (disposed || preference.matches || current !== generation) return;
      const animations: JSAnimation[] = [];
      const cleanups: (() => void)[] = [];
      const entrance = root.querySelectorAll('[data-enter]');
      if (entrance.length)
        animations.push(
          animate(entrance, {
            y: [42, 0],
            opacity: [0, 1],
            duration: 1050,
            delay: stagger(90),
            ease: 'outExpo',
          }),
        );

      const visual = root.querySelector<HTMLElement>('.hero-visual');
      const visualMotion = visual ? createAnimatable(visual, { y: 180, ease: 'out(3)' }) : null;
      let raf = 0;
      const updateScroll = () => {
        raf = 0;
        if (disposed) return;
        const rootTop = root.getBoundingClientRect().top;
        visualMotion?.['y']!(Math.min(1, Math.max(0, -rootTop / 700)) * 90);
      };
      const scheduleScroll = () => {
        if (!raf) raf = requestAnimationFrame(updateScroll);
      };
      window.addEventListener('scroll', scheduleScroll, { passive: true });
      window.addEventListener('resize', scheduleScroll);
      scheduleScroll();
      cleanups.push(() => {
        window.removeEventListener('scroll', scheduleScroll);
        window.removeEventListener('resize', scheduleScroll);
        cancelAnimationFrame(raf);
        visualMotion?.revert();
      });

      const frame = root.querySelector<HTMLElement>('.hero-primary');
      const parallax = root.querySelector<HTMLElement>('.hero-parallax');
      if (frame && parallax) {
        const movement = createAnimatable(parallax, {
          x: 650,
          y: 650,
          rotateX: 650,
          rotateY: 650,
          ease: 'out(3)',
        });
        let bounds = frame.getBoundingClientRect();
        const enter = () => {
          bounds = frame.getBoundingClientRect();
        };
        const move = (event: PointerEvent) => {
          if (event.pointerType === 'touch') return;
          const x = Math.max(
            -0.5,
            Math.min(0.5, (event.clientX - bounds.left) / bounds.width - 0.5),
          );
          const y = Math.max(
            -0.5,
            Math.min(0.5, (event.clientY - bounds.top) / bounds.height - 0.5),
          );
          movement['x']!(x * 13);
          movement['y']!(y * 10);
          movement['rotateY']!(x * 10);
          movement['rotateX']!(-y * 8);
        };
        const leave = () => {
          movement['x']!(0);
          movement['y']!(0);
          movement['rotateX']!(0);
          movement['rotateY']!(0);
        };
        frame.addEventListener('pointerenter', enter);
        frame.addEventListener('pointermove', move);
        frame.addEventListener('pointerleave', leave);
        cleanups.push(() => {
          frame.removeEventListener('pointerenter', enter);
          frame.removeEventListener('pointermove', move);
          frame.removeEventListener('pointerleave', leave);
          movement.revert();
        });
      }

      for (const element of root.querySelectorAll<HTMLElement>('[data-magnetic]')) {
        const magnet = createAnimatable(element, { x: 450, y: 450, ease: 'out(3)' });
        let rect = element.getBoundingClientRect();
        const enter = () => {
          rect = element.getBoundingClientRect();
        };
        const move = (event: PointerEvent) => {
          if (event.pointerType === 'touch') return;
          magnet['x']!((event.clientX - rect.left - rect.width / 2) * 0.075);
          magnet['y']!((event.clientY - rect.top - rect.height / 2) * 0.075);
        };
        const leave = () => {
          magnet['x']!(0);
          magnet['y']!(0);
        };
        element.addEventListener('pointerenter', enter);
        element.addEventListener('pointermove', move);
        element.addEventListener('pointerleave', leave);
        cleanups.push(() => {
          element.removeEventListener('pointerenter', enter);
          element.removeEventListener('pointermove', move);
          element.removeEventListener('pointerleave', leave);
          magnet.revert();
        });
      }

      const observer =
        typeof IntersectionObserver === 'undefined'
          ? null
          : new IntersectionObserver(
              (entries) => {
                for (const entry of entries) {
                  if (!entry.isIntersecting) continue;
                  observer?.unobserve(entry.target);
                  animations.push(
                    animate(entry.target, {
                      y: [30, 0],
                      opacity: [0, 1],
                      duration: 850,
                      ease: 'outExpo',
                    }),
                  );
                }
              },
              { threshold: 0.08 },
            );
      root.querySelectorAll('[data-reveal]').forEach((element) => observer?.observe(element));
      root.dataset['motion'] = 'ready';
      stop = () => {
        observer?.disconnect();
        cleanups.forEach((cleanup) => cleanup());
        animations.forEach((animation) => animation.revert());
        root
          .querySelectorAll<HTMLElement>('.hero-primary-media')
          .forEach((element) => this.cancelFrame(element));
      };
    };
    const safelyStart = () => {
      void start().catch(() => {
        if (!disposed) root.dataset['motion'] = 'static';
      });
    };
    preference.addEventListener('change', safelyStart);
    safelyStart();
    return () => {
      disposed = true;
      generation++;
      preference.removeEventListener('change', safelyStart);
      stop();
      delete root.dataset['motion'];
    };
  }

  reframe(element: HTMLElement): void {
    this.cancelFrame(element);
    if (this.reduced()) return;
    const state = {
      generation: (this.transitions.get(element)?.generation ?? 0) + 1,
      animation: undefined as JSAnimation | undefined,
    };
    this.transitions.set(element, state);
    void import('animejs')
      .then(({ animate }) => {
        if (!element.isConnected || this.reduced() || this.transitions.get(element) !== state)
          return;
        state.animation = animate(element, {
          opacity: [0.4, 1],
          scale: [1.035, 1],
          duration: 850,
          ease: 'outExpo',
        });
      })
      .catch(() => {});
  }

  scrollTo(element: HTMLElement | null): void {
    if (!element) return;
    element.focus({ preventScroll: true });
    element.scrollIntoView({ behavior: this.reduced() ? 'auto' : 'smooth', block: 'start' });
  }
  private cancelFrame(element: HTMLElement): void {
    this.transitions.get(element)?.animation?.revert();
    this.transitions.delete(element);
  }
  private reduced(): boolean {
    return (
      typeof window === 'undefined' ||
      !window.matchMedia ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }
}
