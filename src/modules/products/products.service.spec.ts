import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ProductsRepository } from './products.repository';
import { ProductsService } from './products.service';

const key = { companyId: 'c1', id: 'p1' };
const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('db', { code, clientVersion: '6' });

describe('ProductsService', () => {
  const repository = {
    create: jest.fn(),
    findPage: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const service = new ProductsService(
    repository as unknown as ProductsRepository,
  );

  beforeEach(() => jest.resetAllMocks());

  it('turns a duplicated SKU into 409, on create and update', async () => {
    repository.create.mockRejectedValue(prismaError('P2002'));
    repository.update.mockRejectedValue(prismaError('P2002'));
    const dto = { name: 'Mate', sku: 'M1', unit: 'UNIT' as const };

    await expect(service.create('c1', dto)).rejects.toThrow(ConflictException);
    await expect(service.update(key, dto)).rejects.toThrow(ConflictException);
  });

  it('turns a product that is not there into 404', async () => {
    repository.findOne.mockResolvedValue(null);
    repository.update.mockRejectedValue(prismaError('P2025'));
    repository.delete.mockRejectedValue(prismaError('P2025'));

    await expect(service.get(key)).rejects.toThrow(NotFoundException);
    await expect(service.update(key, { name: 'x' })).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.delete(key)).rejects.toThrow(NotFoundException);
  });

  it('does not hide other errors', async () => {
    const error = new Error('connection lost');
    repository.delete.mockRejectedValue(error);

    await expect(service.delete(key)).rejects.toBe(error);
  });

  it('rejects an update without fields and does not touch the database', async () => {
    await expect(service.update(key, { name: undefined })).rejects.toThrow(
      BadRequestException,
    );
    expect(repository.update).not.toHaveBeenCalled();
  });

  it.each([
    ['there are more rows', ['p3', 'p2', 'p1'], ['p3', 'p2'], 'p2'],
    ['the page is exactly full', ['p2', 'p1'], ['p2', 'p1'], null],
    ['there are no products', [], [], null],
  ])('pages when %s', async (_case, found, shown, nextCursor) => {
    repository.findPage.mockResolvedValue(found.map((id) => ({ id })));

    await expect(service.list('c1', { limit: 2 })).resolves.toEqual({
      items: shown.map((id) => ({ id })),
      nextCursor,
    });
    expect(repository.findPage).toHaveBeenCalledWith('c1', { limit: 3 });
  });
});
