import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { RegisterUserDto } from './register-user.dto';
import { AccountStatus } from '../../domain/entities/account-status.enum';
import { StudentClass } from '../../domain/entities/student-class.enum';

const validBase = {
  firstName: 'Emma',
  lastName: 'Bernard',
  email: 'emma@epsi.fr',
  password: 'Secret123!',
  statusInSchool: AccountStatus.STUDENT,
  studentClass: StudentClass.M1,
  acceptedTermsVersion: 'v1',
};

const STRICT = { whitelist: true, forbidNonWhitelisted: true };
const toDto = (data: object) => plainToInstance(RegisterUserDto, data);

describe('RegisterUserDto', () => {
  it('valide une inscription correcte', async () => {
    expect(await validate(toDto(validBase), STRICT)).toHaveLength(0);
  });

  it('valide une inscription sans champs facultatifs', async () => {
    const errors = await validate(
      toDto({
        ...validBase,
        statusInSchool: AccountStatus.ALUMNI,
        studentClass: undefined,
      }),
      STRICT,
    );
    expect(errors).toHaveLength(0);
  });

  it('rejette isAdmin (un visiteur ne peut pas se déclarer admin)', async () => {
    const errors = await validate(
      toDto({ ...validBase, isAdmin: true }),
      STRICT,
    );
    expect(errors.some((e) => e.property === 'isAdmin')).toBe(true);
  });

  it('rejette passwordHash', async () => {
    const errors = await validate(
      toDto({ ...validBase, passwordHash: 'hash' }),
      STRICT,
    );
    expect(errors.some((e) => e.property === 'passwordHash')).toBe(true);
  });

  it('rejette un acceptedTermsVersion manquant', async () => {
    const { acceptedTermsVersion: _v, ...without } = validBase;
    const errors = await validate(toDto(without), STRICT);
    expect(errors.some((e) => e.property === 'acceptedTermsVersion')).toBe(
      true,
    );
  });

  it.each(['1', 'V1', 'v0', 'latest', '../x'])(
    'rejette un acceptedTermsVersion mal formé (%j)',
    async (version) => {
      const errors = await validate(
        toDto({ ...validBase, acceptedTermsVersion: version }),
        STRICT,
      );
      expect(errors.some((e) => e.property === 'acceptedTermsVersion')).toBe(
        true,
      );
    },
  );

  it('rejette un password manquant ou vide', async () => {
    const { password: _p, ...without } = validBase;
    expect(
      (await validate(toDto(without), STRICT)).some(
        (e) => e.property === 'password',
      ),
    ).toBe(true);
    expect(
      (await validate(toDto({ ...validBase, password: '' }), STRICT)).some(
        (e) => e.property === 'password',
      ),
    ).toBe(true);
  });

  it('rejette un étudiant sans classe', async () => {
    const errors = await validate(
      toDto({ ...validBase, studentClass: undefined }),
      STRICT,
    );
    expect(errors.some((e) => e.property === 'studentClass')).toBe(true);
  });
});
