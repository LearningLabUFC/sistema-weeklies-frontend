import { render, type RenderOptions } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, type MemoryRouterProps } from 'react-router-dom';

import type { SectorContextType } from '@/features/sectors/context/sectorContextDef';
import { ControlledSectorProvider } from '@/test/ControlledSectorProvider';

export interface RenderWithProvidersOptions {
  sectorContext?: Partial<SectorContextType>;
  routerProps?: Omit<MemoryRouterProps, 'children'>;
  renderOptions?: Omit<RenderOptions, 'wrapper'>;
}

export function renderWithProviders(
  ui: ReactElement,
  {
    sectorContext,
    routerProps,
    renderOptions,
  }: RenderWithProvidersOptions = {},
) {
  return render(
    <MemoryRouter {...routerProps}>
      <ControlledSectorProvider value={sectorContext}>
        {ui}
      </ControlledSectorProvider>
    </MemoryRouter>,
    renderOptions,
  );
}
