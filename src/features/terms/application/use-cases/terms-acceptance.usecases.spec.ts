import { TermsAccountNotFoundException } from '../../domain/terms-account-not-found.exception';
import { TermsStatusAccessDeniedException } from '../../domain/terms-status-access-denied.exception';
import { TermsVersionNotCurrentException } from '../../domain/terms-version-not-current.exception';
import { AcceptTermsUseCase } from './accept-terms.usecase';
import { GetTermsStatusUseCase } from './get-terms-status.usecase';

const catalog = (current = 'v2') => ({
  isCurrent: (v: string) => v === current,
  getCurrent: () => ({ version: current, content: '' }),
});

describe('AcceptTermsUseCase', () => {
  it('enregistre l’acceptation de la version courante', async () => {
    const repo = { record: jest.fn().mockResolvedValue(undefined) };
    await new AcceptTermsUseCase(catalog() as never, repo as never).execute(
      7,
      'v2',
    );
    expect(repo.record).toHaveBeenCalledWith(7, 'v2');
  });

  it.each(['v1', 'v99'])(
    'refuse la version %s qui n’est pas la courante',
    async (version) => {
      const repo = { record: jest.fn() };
      await expect(
        new AcceptTermsUseCase(catalog() as never, repo as never).execute(
          7,
          version,
        ),
      ).rejects.toBeInstanceOf(TermsVersionNotCurrentException);
      expect(repo.record).not.toHaveBeenCalled();
    },
  );

  it('délègue l’idempotence au dépôt : une acceptation répétée réussit', async () => {
    const repo = { record: jest.fn().mockResolvedValue(undefined) };
    const useCase = new AcceptTermsUseCase(catalog() as never, repo as never);
    await useCase.execute(7, 'v2');
    await expect(useCase.execute(7, 'v2')).resolves.toBeUndefined();
  });
});

describe('GetTermsStatusUseCase', () => {
  const build = (versions: string[], exists = true, current = 'v2') => {
    const repo = { findVersions: jest.fn().mockResolvedValue(versions) };
    const users = { exists: jest.fn().mockResolvedValue(exists) };
    return {
      repo,
      users,
      useCase: new GetTermsStatusUseCase(
        catalog(current) as never,
        repo as never,
        users as never,
      ),
    };
  };
  const self = { id: 7, isAdmin: false };

  it('compte à jour', async () => {
    const { useCase } = build(['v1', 'v2']);
    expect(await useCase.execute(self, 7)).toEqual({
      lastAcceptedVersion: 'v2',
      currentVersion: 'v2',
      upToDate: true,
    });
  });

  it('compte en retard d’une version', async () => {
    const { useCase } = build(['v1']);
    expect(await useCase.execute(self, 7)).toEqual({
      lastAcceptedVersion: 'v1',
      currentVersion: 'v2',
      upToDate: false,
    });
  });

  it('compte sans aucune acceptation : null et pas à jour', async () => {
    const { useCase } = build([]);
    expect(await useCase.execute(self, 7)).toEqual({
      lastAcceptedVersion: null,
      currentVersion: 'v2',
      upToDate: false,
    });
  });

  it('ordre numérique : v10 est plus récente que v9 et v2', async () => {
    const { useCase } = build(['v2', 'v10', 'v9'], true, 'v10');
    const status = await useCase.execute(self, 7);
    expect(status.lastAcceptedVersion).toBe('v10');
    expect(status.upToDate).toBe(true);
  });

  it('ancienne version acceptée mais pas la courante : pas à jour', async () => {
    const { useCase } = build(['v10'], true, 'v11');
    expect((await useCase.execute(self, 7)).upToDate).toBe(false);
  });

  it('refuse (403) un autre compte pour un non-administrateur, sans sonder son existence', async () => {
    const { useCase, users, repo } = build(['v2']);
    await expect(useCase.execute(self, 8)).rejects.toBeInstanceOf(
      TermsStatusAccessDeniedException,
    );
    expect(users.exists).not.toHaveBeenCalled();
    expect(repo.findVersions).not.toHaveBeenCalled();
  });

  it('autorise un administrateur à consulter un autre compte', async () => {
    const { useCase, repo } = build(['v2']);
    const status = await useCase.execute({ id: 1, isAdmin: true }, 8);
    expect(status.upToDate).toBe(true);
    expect(repo.findVersions).toHaveBeenCalledWith(8);
  });

  it('compte inexistant : TermsAccountNotFoundException (404)', async () => {
    const { useCase } = build([], false);
    await expect(
      useCase.execute({ id: 1, isAdmin: true }, 999),
    ).rejects.toBeInstanceOf(TermsAccountNotFoundException);
  });
});
