import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ROLE_IDS } from '@/config/roles';
import { SectorCard } from '@/features/sectors/components/SectorCard';
import { useAuth } from '@/hooks/useAuth';
import { renderWithProviders } from '@/test/renderWithProviders';
import type { SectorListItem, UserSectorItem } from '@/types/sectors';

vi.mock('@/hooks/useAuth', () => ({
  useAuth: vi.fn(),
}));

const mockSector: SectorListItem = {
  id: 'sector-123',
  nome: 'Inteligência Artificial',
  descricao: 'Pesquisa e desenvolvimento em IA',
  ativo: true,
  criado_em: '2026-01-01T00:00:00Z',
  qtd_membros: 8,
  qtd_lideres: 2,
};

const defaultMemberSectors: UserSectorItem[] = [
  {
    id: 'sector-123',
    nome: 'Inteligência Artificial',
    descricao: 'Pesquisa e desenvolvimento em IA',
    ativo: true,
    papel: 'membro',
  },
];

const mockAuthUser = (
  globalRole: string,
  overrides: {
    id?: string;
    nome_completo?: string;
    email?: string;
    matricula?: string;
  } = {},
) => {
  vi.mocked(useAuth).mockReturnValue({
    user: {
      id: overrides.id ?? 'u1',
      nome_completo: overrides.nome_completo ?? 'User',
      email: overrides.email ?? 'u@test.com',
      matricula: overrides.matricula ?? '1',
      data_nascimento: '2000-01-01',
      data_ingresso: '2024-01-01',
      meta_horas_semanais: 12,
      foto_perfil: '',
      curso_id: 'c1',
      status_id: '1fa85f64-5717-4562-b3fc-2c963f66afa2',
      global_role: globalRole,
    },
    isAuthenticated: true,
    loading: false,
    login: vi.fn(),
    logout: vi.fn(),
    registerUser: vi.fn(),
    checkUserStatus: vi.fn(),
  });
};

describe('SectorCard Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('deve renderizar nome, descrição e contadores separados de membros e líderes', () => {
    mockAuthUser(ROLE_IDS.USUARIO);

    renderWithProviders(<SectorCard sector={mockSector} />, {
      sectorContext: { mySectors: defaultMemberSectors },
    });

    expect(screen.getByText('Inteligência Artificial')).toBeInTheDocument();
    expect(
      screen.getByText('Pesquisa e desenvolvimento em IA'),
    ).toBeInTheDocument();
    expect(screen.getByText('8')).toBeInTheDocument();
    expect(screen.getByText('membros')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('líderes')).toBeInTheDocument();
    expect(screen.getByText('Ativo')).toBeInTheDocument();

    // Usuário comum não vê botão de gerenciar
    expect(screen.queryByText('Gerenciar')).not.toBeInTheDocument();
  });

  it('deve exibir botão Gerenciar para usuários com perfil de Admin', () => {
    mockAuthUser(ROLE_IDS.ADMIN, {
      id: 'admin-1',
      nome_completo: 'Admin',
      email: 'admin@test.com',
    });

    renderWithProviders(<SectorCard sector={mockSector} />, {
      sectorContext: { mySectors: defaultMemberSectors },
    });

    expect(screen.getByText('Gerenciar')).toBeInTheDocument();
  });

  it('permite clicar em Selecionar', async () => {
    const user = userEvent.setup({ delay: null });
    mockAuthUser(ROLE_IDS.USUARIO);

    renderWithProviders(<SectorCard sector={mockSector} />, {
      sectorContext: { mySectors: defaultMemberSectors },
    });

    const selectBtn = screen.getByRole('button', {
      name: /selecionar/i,
    });
    await user.click(selectBtn);
    expect(screen.getByText('Selecionado')).toBeInTheDocument();
  });

  it('exibe botão Conhecer Setor e omite Selecionar para setores aos quais o usuário não pertence', () => {
    mockAuthUser(ROLE_IDS.USUARIO, {
      id: 'u-externo',
      nome_completo: 'User Externo',
      email: 'externo@test.com',
      matricula: '2',
    });

    renderWithProviders(<SectorCard sector={mockSector} />, {
      sectorContext: { mySectors: [] },
    });

    // Botão Conhecer Setor sempre existe
    expect(screen.getByText('Conhecer Setor')).toBeInTheDocument();

    // Como o usuário não é membro deste setor, Selecionar não deve ser exibido
    expect(
      screen.queryByRole('button', { name: /^selecionar$/i }),
    ).not.toBeInTheDocument();
  });

  it('deve exibir botão Acompanhamento Setorial para administradores', () => {
    mockAuthUser(ROLE_IDS.ADMIN, {
      id: 'admin-1',
      nome_completo: 'Admin',
      email: 'admin@test.com',
    });

    renderWithProviders(<SectorCard sector={mockSector} />, {
      sectorContext: { mySectors: defaultMemberSectors },
    });

    expect(
      screen.getByRole('button', { name: /acompanhamento setorial/i }),
    ).toBeInTheDocument();
  });

  it('deve exibir botão Acompanhamento Setorial para líderes do setor', () => {
    mockAuthUser(ROLE_IDS.USUARIO, {
      id: 'lider-1',
      nome_completo: 'Líder',
      email: 'lider@test.com',
    });

    renderWithProviders(<SectorCard sector={mockSector} />, {
      sectorContext: {
        mySectors: [
          {
            id: 'sector-123',
            nome: 'Inteligência Artificial',
            descricao: 'Pesquisa e desenvolvimento em IA',
            ativo: true,
            papel: 'lider',
          },
        ],
      },
    });

    expect(
      screen.getByRole('button', { name: /acompanhamento setorial/i }),
    ).toBeInTheDocument();
  });

  it('não deve exibir botão Acompanhamento Setorial para membros comuns', () => {
    mockAuthUser(ROLE_IDS.USUARIO, { nome_completo: 'User Comum' });

    renderWithProviders(<SectorCard sector={mockSector} />, {
      sectorContext: { mySectors: defaultMemberSectors },
    });

    expect(
      screen.getByRole('button', { name: /selecionar/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /acompanhamento setorial/i }),
    ).not.toBeInTheDocument();
  });
});
