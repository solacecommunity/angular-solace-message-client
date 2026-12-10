import {SolaceMessageClient} from './solace-message-client';
import {provideSolaceMessageClient} from './solace-message-client.provider';
import {AuthenticationScheme, SessionEventCode} from 'solclientjs';
import {SessionFixture} from './testing/session.fixture';
import {provideSession} from './testing/session-provider';
import {TestBed} from '@angular/core/testing';
import {BehaviorSubject, EMPTY, Observable, of, Subject} from 'rxjs';
import {inject, InjectionToken} from '@angular/core';
import {drainMicrotaskQueue, initSolclientFactory} from './testing/testing.utils';
import {SolaceSessionProvider} from './solace-session-provider';

describe('OAuth 2.0', () => {

  beforeEach(() => initSolclientFactory());

  beforeEach(() => {
    vi.spyOn(console, 'warn');
    vi.spyOn(console, 'error');
  });

  it('should invoke access token function in injection context', async () => {
    const sessionFixture = new SessionFixture();
    const ACCESS_TOKEN = new InjectionToken<string>('ACCESS_TOKEN');

    TestBed.configureTestingModule({
      providers: [
        provideSolaceMessageClient({
          url: 'url',
          vpnName: 'vpn',
          authenticationScheme: AuthenticationScheme.OAUTH2,
          accessToken: () => inject(ACCESS_TOKEN),
        }),
        provideSession(sessionFixture),
        {provide: ACCESS_TOKEN, useValue: 'access-token'},
      ],
    });

    TestBed.inject(SolaceMessageClient);
    await drainMicrotaskQueue();

    expect(sessionFixture.sessionProvider.provide).toHaveBeenCalledWith(expect.objectContaining({
      authenticationScheme: AuthenticationScheme.OAUTH2,
      accessToken: 'access-token',
    }));
  });

  it('should subscribe to access token once', async () => {
    const sessionFixture = new SessionFixture();
    let subscriptionCount = 0;

    TestBed.configureTestingModule({
      providers: [
        provideSolaceMessageClient({
          url: 'url',
          vpnName: 'vpn',
          authenticationScheme: AuthenticationScheme.OAUTH2,
          accessToken: () => new Observable(observer => {
            subscriptionCount++;
            observer.next('access-token');
          }),
        }),
        provideSession(sessionFixture),
      ],
    });

    TestBed.inject(SolaceMessageClient);
    await drainMicrotaskQueue();

    expect(subscriptionCount).toBe(1);
  });

  it('should support configuring a "one-time" access token (function)', async () => {
    const sessionFixture = new SessionFixture();
    TestBed.configureTestingModule({
      providers: [
        provideSolaceMessageClient({
          url: 'url',
          vpnName: 'vpn',
          authenticationScheme: AuthenticationScheme.OAUTH2,
          accessToken: () => 'one-time-access-token',
        }),
        provideSession(sessionFixture),
      ],
    });

    const solaceMessageClient = TestBed.inject(SolaceMessageClient);
    await sessionFixture.simulateEvent(SessionEventCode.UP_NOTICE);
    await expect(solaceMessageClient.session).resolves.not.toThrow();

    // expect "solclientjs" to be initialized with the "one-time" access time
    expect(sessionFixture.sessionProvider.provide).toHaveBeenCalledWith(expect.objectContaining({
      authenticationScheme: AuthenticationScheme.OAUTH2,
      accessToken: 'one-time-access-token',
    }));
    expect(sessionFixture.session.updateAuthenticationOnReconnect).toHaveBeenCalledTimes(0);
    expect(console.warn).toHaveBeenCalledWith(expect.stringMatching(/\[AccessTokenProviderCompletedWarning]/));
  });

  it('should support configuring a "one-time" access token (static)', async () => {
    const sessionFixture = new SessionFixture();
    TestBed.configureTestingModule({
      providers: [
        provideSolaceMessageClient({
          url: 'url',
          vpnName: 'vpn',
          authenticationScheme: AuthenticationScheme.OAUTH2,
          accessToken: 'one-time-access-token',
        }),
        provideSession(sessionFixture),
      ],
    });

    const solaceMessageClient = TestBed.inject(SolaceMessageClient);
    await sessionFixture.simulateEvent(SessionEventCode.UP_NOTICE);
    await expect(solaceMessageClient.session).resolves.not.toThrow();

    // expect "solclientjs" to be initialized with the "one-time" access time
    expect(sessionFixture.sessionProvider.provide).toHaveBeenCalledWith(expect.objectContaining({
      authenticationScheme: AuthenticationScheme.OAUTH2,
      accessToken: 'one-time-access-token',
    }));
    expect(sessionFixture.session.updateAuthenticationOnReconnect).toHaveBeenCalledTimes(0);
    expect(console.warn).toHaveBeenCalledWith(expect.stringMatching(/\[AccessTokenProviderCompletedWarning]/));
  });

  it('should inject the access token into the Solace session', async () => {
    const sessionFixture = new SessionFixture();
    const accessToken$ = new Subject<string>();

    TestBed.configureTestingModule({
      providers: [
        provideSolaceMessageClient({
          url: 'url',
          vpnName: 'vpn',
          authenticationScheme: AuthenticationScheme.OAUTH2,
          accessToken: () => accessToken$,
        }),
        provideSession(sessionFixture),
      ],
    });

    // WHEN injected the message client
    TestBed.inject(SolaceMessageClient);
    await drainMicrotaskQueue();

    // THEN expect "solclientjs" not to be initialized yet, but only after having emitted the access token
    expect(sessionFixture.sessionProvider.provide).toHaveBeenCalledTimes(0);
    expect(sessionFixture.session.updateAuthenticationOnReconnect).toHaveBeenCalledTimes(0);

    // WHEN emitted the initial access token
    accessToken$.next('access-token-1');
    await drainMicrotaskQueue();
    // THEN
    // expect "solclientjs" to be initialized with the "one-time" access time
    expect(sessionFixture.sessionProvider.provide).toHaveBeenCalledWith(expect.objectContaining({
      authenticationScheme: AuthenticationScheme.OAUTH2,
      accessToken: 'access-token-1',
    }));
    // expect the access token not to be updated
    expect(sessionFixture.session.updateAuthenticationOnReconnect).toHaveBeenCalledTimes(0);

    sessionFixture.sessionProvider.provide.mockClear();
    sessionFixture.session.updateAuthenticationOnReconnect.mockClear();

    // WHEN emitted a renewed access token
    accessToken$.next('access-token-2');
    // THEN
    // expect "solclientjs" not to be initialized anew
    expect(sessionFixture.sessionProvider.provide).toHaveBeenCalledTimes(0);
    // expect the access token to be updated
    expect(sessionFixture.session.updateAuthenticationOnReconnect).toHaveBeenCalledWith(expect.objectContaining({accessToken: 'access-token-2'}));

    sessionFixture.sessionProvider.provide.mockClear();
    sessionFixture.session.updateAuthenticationOnReconnect.mockClear();

    // WHEN emitted a renewed access token
    accessToken$.next('access-token-3');
    // THEN
    // expect "solclientjs" not to be initialized anew
    expect(sessionFixture.sessionProvider.provide).toHaveBeenCalledTimes(0);
    // expect the access token to be updated
    expect(sessionFixture.session.updateAuthenticationOnReconnect).toHaveBeenCalledWith(expect.objectContaining({accessToken: 'access-token-3'}));
  });

  it('should error if not configured an access token or an `OAuthAccessTokenProvider` [NullAccessTokenConfigError]', async () => {
    const sessionFixture = new SessionFixture();
    TestBed.configureTestingModule({
      providers: [
        provideSolaceMessageClient({
          url: 'url',
          vpnName: 'vpn',
          authenticationScheme: AuthenticationScheme.OAUTH2,
        }),
        provideSession(sessionFixture),
      ],
    });

    const client = TestBed.inject(SolaceMessageClient);
    await expect(client.session).rejects.toThrow('[NullAccessTokenConfigError]');

    expect(console.error).toHaveBeenCalledWith(expect.stringMatching(/\[SolaceMessageClient]/), expect.objectContaining({message: expect.stringMatching(/\[NullAccessTokenConfigError]/) as string}));
    expect(TestBed.inject(SolaceSessionProvider).provide).toHaveBeenCalledTimes(0);
    expect(sessionFixture.session.updateAuthenticationOnReconnect).toHaveBeenCalledTimes(0);
  });

  it('should error when emitting `null` as the initial access token [NullAccessTokenError]', async () => {
    const sessionFixture = new SessionFixture();
    TestBed.configureTestingModule({
      providers: [
        provideSolaceMessageClient({
          url: 'url',
          vpnName: 'vpn',
          authenticationScheme: AuthenticationScheme.OAUTH2,
          accessToken: () => of(null! as string),
        }),
        provideSession(sessionFixture),
      ],
    });

    const client = TestBed.inject(SolaceMessageClient);
    await expect(client.session).rejects.toThrow('[NullAccessTokenError]');

    expect(console.error).toHaveBeenCalledWith(expect.stringMatching(/\[SolaceMessageClient]/), expect.objectContaining({message: expect.stringMatching(/\[NullAccessTokenError]/) as string}));
    expect(sessionFixture.sessionProvider.provide).toHaveBeenCalledTimes(0);
    expect(sessionFixture.session.updateAuthenticationOnReconnect).toHaveBeenCalledTimes(0);
  });

  it('should error when emitting `undefined` as the initial access token [NullAccessTokenError]', async () => {
    const sessionFixture = new SessionFixture();
    TestBed.configureTestingModule({
      providers: [
        provideSolaceMessageClient({
          url: 'url',
          vpnName: 'vpn',
          authenticationScheme: AuthenticationScheme.OAUTH2,
          accessToken: () => of(undefined! as string),
        }),
        provideSession(sessionFixture),
      ],
    });

    const client = TestBed.inject(SolaceMessageClient);
    await expect(client.session).rejects.toThrow('[NullAccessTokenError]');

    expect(console.error).toHaveBeenCalledWith(expect.stringMatching(/\[SolaceMessageClient]/), expect.objectContaining({message: expect.stringMatching(/\[NullAccessTokenError]/) as string}));
    expect(sessionFixture.sessionProvider.provide).toHaveBeenCalledTimes(0);
    expect(sessionFixture.session.updateAuthenticationOnReconnect).toHaveBeenCalledTimes(0);
  });

  it('should error when the access token Observable completes without having emitted an access token [EmptyAccessTokenError]', async () => {
    const sessionFixture = new SessionFixture();
    TestBed.configureTestingModule({
      providers: [
        provideSolaceMessageClient({
          url: 'url',
          vpnName: 'vpn',
          authenticationScheme: AuthenticationScheme.OAUTH2,
          accessToken: () => EMPTY,
        }),
        provideSession(sessionFixture),
      ],
    });

    const client = TestBed.inject(SolaceMessageClient);
    await expect(client.session).rejects.toThrow('[EmptyAccessTokenError]');

    expect(console.error).toHaveBeenCalledWith(expect.stringMatching(/\[SolaceMessageClient]/), expect.objectContaining({message: expect.stringMatching(/\[EmptyAccessTokenError]/) as string}));
    expect(sessionFixture.sessionProvider.provide).toHaveBeenCalledTimes(0);
    expect(sessionFixture.session.updateAuthenticationOnReconnect).toHaveBeenCalledTimes(0);
  });

  it('should warn when the access token Observable completes [AccessTokenProviderCompletedWarning] (1/2)', async () => {
    const sessionFixture = new SessionFixture();
    TestBed.configureTestingModule({
      providers: [
        provideSolaceMessageClient({
          url: 'url',
          vpnName: 'vpn',
          authenticationScheme: AuthenticationScheme.OAUTH2,
          accessToken: () => of('access token'), // completes after emitted the initial access token,
        }),
        provideSession(sessionFixture),
      ],
    });

    TestBed.inject(SolaceMessageClient);
    await sessionFixture.simulateEvent(SessionEventCode.UP_NOTICE);

    expect(console.warn).toHaveBeenCalledWith(expect.stringMatching(/\[AccessTokenProviderCompletedWarning]/));
  });

  it('should warn when the access token Observable completes [AccessTokenProviderCompletedWarning] (2/2)', async () => {
    const sessionFixture = new SessionFixture();
    TestBed.configureTestingModule({
      providers: [
        provideSolaceMessageClient({
          url: 'url',
          vpnName: 'vpn',
          authenticationScheme: AuthenticationScheme.OAUTH2,
          accessToken: () => of('access token 1', 'access token 2', 'access token 3'), // completes after 3 emissions
        }),
        provideSession(sessionFixture),
      ],
    });

    TestBed.inject(SolaceMessageClient);
    await sessionFixture.simulateEvent(SessionEventCode.UP_NOTICE);

    expect(console.warn).toHaveBeenCalledWith(expect.stringMatching(/\[AccessTokenProviderCompletedWarning]/));
  });

  it('should error when emitting `null` as access token [NullAccessTokenError]', async () => {
    const sessionFixture = new SessionFixture();
    const accessToken$ = new BehaviorSubject<string>('access-token-1');

    TestBed.configureTestingModule({
      providers: [
        provideSolaceMessageClient({
          url: 'url',
          vpnName: 'vpn',
          authenticationScheme: AuthenticationScheme.OAUTH2,
          accessToken: () => accessToken$,
        }),
        provideSession(sessionFixture),
      ],
    });

    TestBed.inject(SolaceMessageClient);
    await sessionFixture.simulateEvent(SessionEventCode.UP_NOTICE);

    accessToken$.next('access-token-2');
    accessToken$.next('access-token-3');
    expect(console.error).not.toHaveBeenCalledWith(expect.stringMatching(/\[NullAccessTokenError]/));

    accessToken$.next(null!);
    expect(console.error).toHaveBeenCalledWith(expect.stringMatching(/\[NullAccessTokenError]/));
  });
});
