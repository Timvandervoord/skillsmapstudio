<!-- A small radar chart. public/favicon.svg is the same drawing without the spokes, which would blur when it is that small. -->
<svg viewBox="0 0 32 32" aria-hidden="true">
  <path
    class="spokes"
    d="M16 16.5V2.5M16 16.5 29.3 12.2M16 16.5 24.2 27.8M16 16.5 7.8 27.8M16 16.5 2.7 12.2"
  />
  <path class="edge" d="M16 2.5 29.3 12.2 24.2 27.8H7.8L2.7 12.2Z" />
  <path class="area" d="M16 7.5 21 14.9 21.9 24.6 13 20.6 8 13.9Z" />
</svg>

<style>
  svg {
    flex: none;
    width: var(--logo-size);
    height: var(--logo-size);
    fill: none;
    stroke: var(--color-accent);
    stroke-linejoin: round;
    stroke-linecap: round;
  }

  .spokes {
    stroke-width: 1.5;
    stroke-opacity: 0.45;
  }

  .edge {
    stroke-width: 2;
  }

  .area {
    fill: var(--color-accent);
    stroke-width: 1.5;
  }
</style>
