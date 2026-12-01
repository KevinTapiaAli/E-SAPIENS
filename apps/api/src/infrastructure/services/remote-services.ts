import { Injectable } from '@nestjs/common';
import type {
  ExecutiveDashboard,
  DataCenterResult,
  DataCenterExport,
  PublicCourse,
  PublicCourseDetail,
  PublicLibraryDetail,
  PublicLibraryItem,
  PublicPage,
} from '@esapiens/contracts';
import { PublicListQueryDto } from '../../common/http/dto/public-list-query.dto';
import {
  CreatePaymentOrderDto,
  ReviewTransferDto,
  SubmitTransferReceiptDto,
} from '../../modules/payments/payments.dto';
import { ServiceClient } from './service-client';

function queryString(query: PublicListQueryDto): string {
  const params = new URLSearchParams({ limit: String(query.limit) });
  if (query.q) params.set('q', query.q);
  if (query.cursor) params.set('cursor', query.cursor);
  return params.toString();
}

@Injectable()
export class RemoteCatalogService {
  constructor(private readonly client: ServiceClient) {}
  list(query: PublicListQueryDto) {
    return this.client.request<PublicPage<PublicCourse>>(
      'content',
      `courses?${queryString(query)}`,
    );
  }
  detail(slug: string) {
    return this.client.request<PublicCourseDetail>(
      'content',
      `courses/${encodeURIComponent(slug)}`,
    );
  }
}

@Injectable()
export class RemoteLibraryService {
  constructor(private readonly client: ServiceClient) {}
  list(query: PublicListQueryDto) {
    return this.client.request<PublicPage<PublicLibraryItem>>(
      'content',
      `library?${queryString(query)}`,
    );
  }
  detail(id: string) {
    return this.client.request<PublicLibraryDetail>(
      'content',
      `library/${encodeURIComponent(id)}`,
    );
  }
}

@Injectable()
export class RemoteAnalyticsService {
  constructor(private readonly client: ServiceClient) {}
  dashboard(days: number) {
    return this.client.request<ExecutiveDashboard>(
      'analytics',
      `analytics/dashboard?days=${days}`,
    );
  }
  visit(visitor: string, resource: string) {
    return this.client.request<void>('analytics', 'analytics/visit', {
      visitor,
      path: resource,
    });
  }
}

@Injectable()
export class RemoteDataCenterService {
  constructor(private readonly client: ServiceClient) {}
  private params(
    query: import('../../modules/analytics/data-center.dto').DataCenterQuery,
  ) {
    const params = new URLSearchParams();
    for (const key of [
      'days',
      'courseId',
      'state',
      'courseState',
      'requestState',
      'stage',
      'indicator',
      'page',
      'pageSize',
      'sort',
      'direction',
    ] as const) {
      const value = query[key];
      if (value !== undefined) params.set(key, String(value));
    }
    return params.toString();
  }
  query(
    query: import('../../modules/analytics/data-center.dto').DataCenterQuery,
  ) {
    return this.client.request<DataCenterResult>(
      'analytics',
      `analytics/data-center?${this.params(query)}`,
    );
  }
  export(
    query: import('../../modules/analytics/data-center.dto').DataCenterQuery,
  ) {
    return this.client.request<DataCenterExport>(
      'analytics',
      `analytics/data-center/export?${this.params(query)}`,
    );
  }
}

@Injectable()
export class RemotePaymentsService {
  constructor(private readonly client: ServiceClient) {}

  createOrder(dto: CreatePaymentOrderDto) {
    return this.client.request<unknown>('payments', 'payments/orders', dto);
  }

  submitReceipt(paymentId: string, dto: SubmitTransferReceiptDto) {
    return this.client.request<unknown>(
      'payments',
      `payments/${encodeURIComponent(paymentId)}/receipt`,
      dto,
    );
  }

  reviewTransfer(paymentId: string, dto: ReviewTransferDto) {
    return this.client.request<unknown>(
      'payments',
      `payments/${encodeURIComponent(paymentId)}/review`,
      dto,
    );
  }

  listMyTransfers() {
    return this.client.request<unknown[]>('payments', 'payments/my-transfers');
  }
}
