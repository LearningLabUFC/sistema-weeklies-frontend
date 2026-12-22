import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useAsyncQuery } from '@/hooks/useAsyncQuery';

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useAsyncQuery', () => {
  it('carrega dados na montagem quando enabled for true', async () => {
    const queryFn = vi.fn().mockResolvedValue({ id: 1, name: 'Setor A' });

    const { result } = renderHook(() => useAsyncQuery(queryFn));

    expect(result.current.isLoading).toBe(true);

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.data).toEqual({ id: 1, name: 'Setor A' });
    expect(queryFn).toHaveBeenCalledTimes(1);
  });

  it('não dispara consultas repetidas ao re-renderizar com nova referência de options inline', async () => {
    const queryFn = vi.fn().mockResolvedValue('ok');

    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) =>
        useAsyncQuery(queryFn, { enabled }),
      {
        initialProps: { enabled: true },
      },
    );

    await waitFor(() => {
      expect(result.current.data).toBe('ok');
    });

    expect(queryFn).toHaveBeenCalledTimes(1);

    // Múltiplos re-renders passando um novo objeto { enabled: true }
    rerender({ enabled: true });
    rerender({ enabled: true });
    rerender({ enabled: true });

    // Aguarda para garantir que timers ou effects adicionais não disparam
    await new Promise(r => setTimeout(r, 50));

    expect(queryFn).toHaveBeenCalledTimes(1);
  });

  it('respeita enabled: false e só executa quando habilitado', async () => {
    const queryFn = vi.fn().mockResolvedValue('resultado-habilitado');

    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) =>
        useAsyncQuery(queryFn, { enabled }),
      {
        initialProps: { enabled: false },
      },
    );

    expect(result.current.isLoading).toBe(false);
    expect(queryFn).not.toHaveBeenCalled();

    // Habilita
    rerender({ enabled: true });

    await waitFor(() => {
      expect(result.current.data).toBe('resultado-habilitado');
    });

    expect(queryFn).toHaveBeenCalledTimes(1);
  });

  it('re-executa consulta via refetch() manual', async () => {
    const queryFn = vi
      .fn()
      .mockResolvedValueOnce('primeira')
      .mockResolvedValueOnce('segunda');

    const { result } = renderHook(() => useAsyncQuery(queryFn));

    await waitFor(() => {
      expect(result.current.data).toBe('primeira');
    });

    expect(queryFn).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.refetch();
    });

    expect(result.current.data).toBe('segunda');
    expect(queryFn).toHaveBeenCalledTimes(2);
  });

  it('descarta resposta atrasada de consulta anterior quando queryFn muda (race condition)', async () => {
    const deferredA = createDeferred<string>();
    const deferredB = createDeferred<string>();

    const queryFnA = vi.fn(() => deferredA.promise);
    const queryFnB = vi.fn(() => deferredB.promise);
    const onSuccess = vi.fn();

    const { result, rerender } = renderHook(
      ({ fn }: { fn: () => Promise<string> }) =>
        useAsyncQuery(fn, { onSuccess }),
      {
        initialProps: { fn: queryFnA },
      },
    );

    await waitFor(() => {
      expect(queryFnA).toHaveBeenCalledTimes(1);
    });

    // Troca rapidamente para outra consulta antes da primeira resolver
    rerender({ fn: queryFnB });

    await waitFor(() => {
      expect(queryFnB).toHaveBeenCalledTimes(1);
    });

    // A segunda consulta (mais recente) responde primeiro
    await act(async () => {
      deferredB.resolve('dados-setor-B');
      await deferredB.promise;
    });

    expect(result.current.data).toBe('dados-setor-B');
    expect(result.current.isLoading).toBe(false);
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(onSuccess).toHaveBeenCalledWith('dados-setor-B');

    // A primeira consulta (obsoleta) resolve depois e deve ser descartada
    await act(async () => {
      deferredA.resolve('dados-setor-A');
      await deferredA.promise;
    });

    expect(result.current.data).toBe('dados-setor-B');
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it('descarta erro atrasado de consulta anterior quando uma nova consulta já foi concluída', async () => {
    const deferredA = createDeferred<string>();
    const deferredB = createDeferred<string>();

    const queryFnA = vi.fn(() => deferredA.promise);
    const queryFnB = vi.fn(() => deferredB.promise);
    const onError = vi.fn();

    const { result, rerender } = renderHook(
      ({ fn }: { fn: () => Promise<string> }) => useAsyncQuery(fn, { onError }),
      {
        initialProps: { fn: queryFnA },
      },
    );

    await waitFor(() => {
      expect(queryFnA).toHaveBeenCalledTimes(1);
    });

    rerender({ fn: queryFnB });

    await waitFor(() => {
      expect(queryFnB).toHaveBeenCalledTimes(1);
    });

    await act(async () => {
      deferredB.resolve('dados-setor-B');
      await deferredB.promise;
    });

    expect(result.current.data).toBe('dados-setor-B');
    expect(result.current.error).toBeNull();

    // Erro tardio da consulta A não pode sobrescrever o estado atual
    await act(async () => {
      deferredA.reject(new Error('Falha atrasada'));
      await deferredA.promise.catch(() => {});
    });

    expect(result.current.data).toBe('dados-setor-B');
    expect(result.current.error).toBeNull();
    expect(onError).not.toHaveBeenCalled();
  });

  it('ignora resposta e onSuccess quando o componente desmonta durante uma requisição pendente', async () => {
    const deferred = createDeferred<string>();
    const queryFn = vi.fn(() => deferred.promise);
    const onSuccess = vi.fn();

    const { unmount } = renderHook(() => useAsyncQuery(queryFn, { onSuccess }));

    await waitFor(() => {
      expect(queryFn).toHaveBeenCalledTimes(1);
    });

    unmount();

    await act(async () => {
      deferred.resolve('resposta-tardia');
      await deferred.promise;
    });

    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('ignora erro e onError quando o componente desmonta durante uma requisição pendente', async () => {
    const deferred = createDeferred<string>();
    const queryFn = vi.fn(() => deferred.promise);
    const onError = vi.fn();

    const { unmount } = renderHook(() => useAsyncQuery(queryFn, { onError }));

    await waitFor(() => {
      expect(queryFn).toHaveBeenCalledTimes(1);
    });

    unmount();

    await act(async () => {
      deferred.reject(new Error('Erro tardio após unmount'));
      await deferred.promise.catch(() => {});
    });

    expect(onError).not.toHaveBeenCalled();
  });
});
