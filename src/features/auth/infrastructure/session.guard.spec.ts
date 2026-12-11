import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from './decorators';
import { SessionGuard } from './session.guard';

const contextFor = (request: object, type = 'http') =>
  ({
    getType: () => type,
    getHandler: () => 'handler',
    getClass: () => 'class',
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

describe('SessionGuard', () => {
  let reflector: { getAllAndOverride: jest.Mock };
  let authenticator: { authenticate: jest.Mock };
  let guard: SessionGuard;

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) };
    authenticator = { authenticate: jest.fn() };
    guard = new SessionGuard(
      reflector as unknown as Reflector,
      authenticator as never,
    );
  });

  it('laisse passer une route @Public() sans authentifier', async () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    await expect(guard.canActivate(contextFor({ headers: {} }))).resolves.toBe(
      true,
    );
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(IS_PUBLIC_KEY, [
      'handler',
      'class',
    ]);
    expect(authenticator.authenticate).not.toHaveBeenCalled();
  });

  it('refuse (401) sans session valide', async () => {
    authenticator.authenticate.mockResolvedValue(null);
    await expect(
      guard.canActivate(contextFor({ headers: {} })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('pose request.user pour une session valide et ignore x-requesting-user-id', async () => {
    authenticator.authenticate.mockResolvedValue({ id: 7, isAdmin: false });
    const request: Record<string, unknown> = {
      headers: { cookie: 'connectus_sid=abc', 'x-requesting-user-id': '8' },
    };
    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(authenticator.authenticate).toHaveBeenCalledWith(
      'connectus_sid=abc',
    );
    expect(request.user).toEqual({ id: 7, isAdmin: false });
  });

  it('ne s’applique pas aux contextes WebSocket', async () => {
    await expect(guard.canActivate(contextFor({}, 'ws'))).resolves.toBe(true);
    expect(authenticator.authenticate).not.toHaveBeenCalled();
  });
});
