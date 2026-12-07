import env from './env';
import { ERROR_CODES } from '../constants/errorCodes';
import { AppError } from '../utils/AppError';

export interface SslcommerzInitInput {
  tranId: string;
  amountBDT: number;
  currency: 'BDT';
  productName: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerAddress: string;
  customerCity: string;
  shipName: string;
  shipAddress: string;
  shipCity: string;
  paymentId: string;
  parcelId: string;
  trackingId: string;
}

export interface SslcommerzInitResponse {
  status?: string;
  failedreason?: string;
  sessionkey?: string;
  GatewayPageURL?: string;
}

export interface SslcommerzValidationResponse {
  status?: string;
  tran_id?: string;
  val_id?: string;
  amount?: string | number;
  currency?: string;
  currency_type?: string;
  bank_tran_id?: string;
  error?: string;
}

export interface SslcommerzTransactionQueryResponse {
  APIConnect?: string;
  no_of_trans_found?: number;
  element?: SslcommerzValidationResponse[];
}

const REQUEST_TIMEOUT_MS = 15000;

const getBaseUrl = (): string =>
  env.SSLCOMMERZ.IS_SANDBOX ? 'https://sandbox.sslcommerz.com' : 'https://securepay.sslcommerz.com';

const assertSslcommerzCredentials = (): { storeId: string; storePassword: string } => {
  const storeId = env.SSLCOMMERZ.STORE_ID;
  const storePassword = env.SSLCOMMERZ.STORE_PASSWORD;

  if (!storeId || !storePassword) {
    throw new AppError(503, 'SSLCommerz credentials are not configured on the server', ERROR_CODES.SERVICE_UNAVAILABLE);
  }

  return { storeId, storePassword };
};

const fetchWithTimeout = async (url: string, init?: RequestInit): Promise<Response> => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (error) {
    const message =
      error instanceof Error && error.name === 'AbortError'
        ? 'SSLCommerz gateway request timed out'
        : 'Unable to reach SSLCommerz gateway';
    throw new AppError(502, message, ERROR_CODES.PAYMENT_GATEWAY_ERROR);
  } finally {
    clearTimeout(timeout);
  }
};

export const sslcommerzClient = {
  async initSession(input: SslcommerzInitInput): Promise<{
    gatewayUrl: string;
    sessionKey?: string;
  }> {
    const { storeId, storePassword } = assertSslcommerzCredentials();

    const body = new URLSearchParams({
      store_id: storeId,
      store_passwd: storePassword,
      total_amount: input.amountBDT.toFixed(2),
      currency: input.currency,
      tran_id: input.tranId,
      success_url: env.SSLCOMMERZ.SUCCESS_URL,
      fail_url: env.SSLCOMMERZ.FAIL_URL,
      cancel_url: env.SSLCOMMERZ.CANCEL_URL,
      ipn_url: env.SSLCOMMERZ.IPN_URL,
      shipping_method: 'Courier',
      product_name: input.productName,
      product_category: 'Logistics',
      product_profile: 'general',
      cus_name: input.customerName,
      cus_email: input.customerEmail,
      cus_add1: input.customerAddress,
      cus_city: input.customerCity,
      cus_postcode: '1000',
      cus_country: 'Bangladesh',
      cus_phone: input.customerPhone,
      ship_name: input.shipName,
      ship_add1: input.shipAddress,
      ship_city: input.shipCity,
      ship_postcode: '1000',
      ship_country: 'Bangladesh',
      value_a: input.paymentId,
      value_b: input.parcelId,
      value_c: input.trackingId,
    });

    const response = await fetchWithTimeout(`${getBaseUrl()}/gwprocess/v4/api.php`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });

    if (!response.ok) {
      throw new AppError(
        502,
        `SSLCommerz session initiation failed (HTTP ${response.status})`,
        ERROR_CODES.PAYMENT_GATEWAY_ERROR
      );
    }

    const data = (await response.json()) as SslcommerzInitResponse;
    if (data.status !== 'SUCCESS' || !data.GatewayPageURL) {
      throw new AppError(
        502,
        data.failedreason?.trim() || 'SSLCommerz failed to create payment session',
        ERROR_CODES.PAYMENT_GATEWAY_ERROR
      );
    }

    return {
      gatewayUrl: data.GatewayPageURL,
      sessionKey: data.sessionkey,
    };
  },

  async validateByValId(valId: string): Promise<SslcommerzValidationResponse> {
    const { storeId, storePassword } = assertSslcommerzCredentials();

    const params = new URLSearchParams({
      val_id: valId,
      store_id: storeId,
      store_passwd: storePassword,
      format: 'json',
    });

    const response = await fetchWithTimeout(
      `${getBaseUrl()}/validator/api/validationserverAPI.php?${params.toString()}`,
      { method: 'GET' }
    );

    if (!response.ok) {
      throw new AppError(
        502,
        `SSLCommerz validation failed (HTTP ${response.status})`,
        ERROR_CODES.PAYMENT_GATEWAY_ERROR
      );
    }

    return (await response.json()) as SslcommerzValidationResponse;
  },

  async queryByTranId(tranId: string): Promise<SslcommerzTransactionQueryResponse> {
    const { storeId, storePassword } = assertSslcommerzCredentials();

    const params = new URLSearchParams({
      tran_id: tranId,
      store_id: storeId,
      store_passwd: storePassword,
      format: 'json',
    });

    const response = await fetchWithTimeout(
      `${getBaseUrl()}/validator/api/merchantTransIDvalidationAPI.php?${params.toString()}`,
      { method: 'GET' }
    );

    if (!response.ok) {
      throw new AppError(
        502,
        `SSLCommerz transaction query failed (HTTP ${response.status})`,
        ERROR_CODES.PAYMENT_GATEWAY_ERROR
      );
    }

    return (await response.json()) as SslcommerzTransactionQueryResponse;
  },
};
