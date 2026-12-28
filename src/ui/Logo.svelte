<!-- A small radar chart, without spokes because these would blur at this size -->
<svg viewBox="0 0 32 32" aria-hidden="true">
  <path class="edge" d="M16 2.5 29.3 12.2 24.2 27.8H7.8L2.7 12.2Z" />
  <path class="area" d="M16 8 21.2 14.8 21.6 24 13 20.6 8.6 14.1Z" />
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

  .edge {
    stroke-width: 2.75;
  }

  .area {
    fill: var(--color-accent);
    stroke-width: 1.5;
  }
</style>
