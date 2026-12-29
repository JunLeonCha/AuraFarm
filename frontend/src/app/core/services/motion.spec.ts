import { TestBed } from '@angular/core/testing';
import { Motion } from './motion';

describe('Motion', () => {
  let service: Motion;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Motion);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('garde les contenus visibles et retire ses écouteurs en mouvement réduit', () => {
    const original = Object.getOwnPropertyDescriptor(window, 'matchMedia');
    const removeEventListener = vi.fn();
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({ matches: true, addEventListener: vi.fn(), removeEventListener }),
    });
    try {
      const root = document.createElement('section');
      root.innerHTML = '<h1 data-enter>Une pièce à vivre</h1>';
      const dispose = service.mount(root);
      expect(root.dataset['motion']).toBe('reduced');
      expect(root.querySelector('h1')?.style.opacity).toBe('');
      dispose();
      expect(removeEventListener).toHaveBeenCalledWith('change', expect.any(Function));
      expect(root.dataset['motion']).toBeUndefined();
    } finally {
      if (original) Object.defineProperty(window, 'matchMedia', original);
      else Reflect.deleteProperty(window, 'matchMedia');
    }
  });
});
