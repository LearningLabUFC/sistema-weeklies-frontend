import { type ReactNode, useState } from 'react';
import { vi } from 'vitest';

import {
  SectorContext,
  type SectorContextType,
} from '@/features/sectors/context/sectorContextDef';

interface ControlledSectorProviderProps {
  value?: Partial<SectorContextType>;
  children: ReactNode;
}

function buildDefaultSectorContext(
  overrides: Partial<SectorContextType> = {},
): SectorContextType {
  const mySectors = overrides.mySectors ?? [];

  return {
    sectors: [],
    mySectors,
    isMemberOf: (sectorId: string) => mySectors.some(s => s.id === sectorId),
    getMyRole: (sectorId: string) =>
      mySectors.find(s => s.id === sectorId)?.papel ?? null,
    selectedSectorId: null,
    selectedSectorName: null,
    selectedSector: null,
    selectSector: vi.fn(),
    setSelectedSectorId: vi.fn(),
    clearSelectedSector: vi.fn(),
    isLoading: false,
    refreshSectors: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

export function ControlledSectorProvider({
  value,
  children,
}: ControlledSectorProviderProps) {
  const [selected, setSelected] = useState<{
    id: string;
    nome: string;
  } | null>(
    value?.selectedSectorId
      ? { id: value.selectedSectorId, nome: value.selectedSectorName ?? '' }
      : null,
  );

  const base = buildDefaultSectorContext(value);

  const selectSector = (id: string, nome: string) => {
    setSelected({ id, nome });
    value?.selectSector?.(id, nome);
  };

  const clearSelectedSector = () => {
    setSelected(null);
    value?.clearSelectedSector?.();
  };

  const selectedSector =
    value?.selectedSector !== undefined
      ? value.selectedSector
      : selected?.id
        ? (base.sectors.find(s => s.id === selected.id) ?? null)
        : null;

  const contextValue: SectorContextType = {
    ...base,
    selectedSectorId: selected?.id ?? null,
    selectedSectorName: selected?.nome ?? null,
    selectedSector,
    selectSector,
    clearSelectedSector,
  };

  return (
    <SectorContext.Provider value={contextValue}>
      {children}
    </SectorContext.Provider>
  );
}
