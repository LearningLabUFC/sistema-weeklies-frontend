import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ROLE_IDS } from '@/config/roles';
import { sectorsApi } from '@/features/sectors/api/sectorsApi';
import { useAlertDialog } from '@/hooks/useAlertDialog';
import { useAuth } from '@/hooks/useAuth';
import AdminSectorsList from '@/pages/admin/Sectors/AdminSectorsList';
import { renderWithProviders } from '@/test/renderWithProviders';

vi.mock('@/hooks/useAuth', () => ({
  useAuth: vi.fn(),
}));

vi.mock('@/hooks/useAlertDialog', () => ({
  useAlertDialog: vi.fn(),
}));

vi.mock('@/features/sectors/api/sectorsApi', () => ({
  sectorsApi: {
    list: vi.fn(),
    delete: vi.fn(),
  },
}));

const mockAuthWithRole = (
  globalRole: string,
  overrides: { id?: string; nome_completo?: string; email?: string } = {},
) => {
  vi.mocked(useAuth).mockReturnValue({
    user: {
      id: overrides.id ?? 'admin-1',
      nome_completo: overrides.nome_completo ?? 'Admin',
      email: overrides.email ?? 'admin@ufc.br',
      matricula: '1',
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

describe('AdminSectorsList Page', () => {
  const mockShowAlert = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAlertDialog).mockReturnValue({
      showAlertDialog: mockShowAlert,
      hideAlertDialog: vi.fn(),
    });

    vi.mocked(sectorsApi.list).mockResolvedValue({
      setores: [
        {
          id: 'sec-1',
          nome: 'Front-end',
          descricao: 'Setor de interfaces',
          ativo: true,
          criado_em: '2026-01-01T00:00:00Z',
          qtd_membros: 4,
          qtd_lideres: 1,
        },
      ],
      total: 1,
      pagina: 1,
      limite: 10,
    });
  });

  it('deve listar setores e permitir abrir modal de novo setor', async () => {
    const user = userEvent.setup({ delay: null });
    mockAuthWithRole(ROLE_IDS.ADMIN);

    renderWithProviders(<AdminSectorsList />);

    expect(await screen.findByText('Front-end')).toBeInTheDocument();
    expect(screen.getByText('Setor de interfaces')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();

    const novoBtn = screen.getByRole('button', { name: /novo setor/i });
    await user.click(novoBtn);

    expect(screen.getByText('Criar Novo Setor')).toBeInTheDocument();
  });

  it('não deve exibir botão de exclusão (S05) para Admin comum', async () => {
    mockAuthWithRole(ROLE_IDS.ADMIN);

    renderWithProviders(<AdminSectorsList />);

    expect(await screen.findByText('Front-end')).toBeInTheDocument();
    expect(
      screen.queryByTitle(/desativar setor \(soft delete\)/i),
    ).not.toBeInTheDocument();
  });

  it('deve exibir botão de exclusão (S05) para Super Admin', async () => {
    mockAuthWithRole(ROLE_IDS.SUPER_ADMIN, {
      id: 'super-1',
      nome_completo: 'Super Admin',
      email: 'super@ufc.br',
    });

    renderWithProviders(<AdminSectorsList />);

    expect(await screen.findByText('Front-end')).toBeInTheDocument();
    expect(
      screen.getByTitle(/desativar setor \(soft delete\)/i),
    ).toBeInTheDocument();
  });
});
