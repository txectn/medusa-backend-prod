import { AbstractPaymentProvider, MedusaError, PaymentSessionStatus } from "@medusajs/framework/utils"
import type {
    AuthorizePaymentInput,
    AuthorizePaymentOutput,
    CancelPaymentInput,
    CancelPaymentOutput,
    CapturePaymentInput,
    CapturePaymentOutput,
    DeletePaymentInput,
    DeletePaymentOutput,
    GetPaymentStatusInput,
    GetPaymentStatusOutput,
    InitiatePaymentInput,
    InitiatePaymentOutput,
    RefundPaymentInput,
    RefundPaymentOutput,
    RetrievePaymentInput,
    RetrievePaymentOutput,
    UpdatePaymentInput,
    UpdatePaymentOutput,
    WebhookActionResult,
    ProviderWebhookPayload,
} from "@medusajs/framework/types"

type SSLCommerzOptions = {
    store_id: string
    store_passwd: string
    is_live?: boolean
    backend_url?: string
    storefront_url?: string
}

export class SSLCommerzProviderService extends AbstractPaymentProvider<SSLCommerzOptions> {
    static identifier = "sslcommerz"
    protected options_: SSLCommerzOptions

    constructor(container: Record<string, unknown>, options: SSLCommerzOptions) {
        super(container, options)
        this.options_ = options
    }

    private get baseUrl(): string {
        return this.options_.is_live
            ? "https://securepay.sslcommerz.com"
            : "https://sandbox.sslcommerz.com"
    }

    async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
        const { amount, currency_code, context } = input
        const tran_id = `TXN_${Date.now()}_${Math.random().toString(36).slice(2, 8).toUpperCase()}`
        const backendUrl = this.options_.backend_url || "http://localhost:9000"

        const params = new URLSearchParams({
            store_id: this.options_.store_id,
            store_passwd: this.options_.store_passwd,
            total_amount: Number(amount).toFixed(2),
            currency: currency_code.toUpperCase(),
            tran_id,
            success_url: `${backendUrl}/hooks/payments/sslcommerz/success`,
            fail_url: `${backendUrl}/hooks/payments/sslcommerz/fail`,
            cancel_url: `${backendUrl}/hooks/payments/sslcommerz/cancel`,
            ipn_url: `${backendUrl}/hooks/payments/sslcommerz/ipn`,
            cus_name: context?.customer?.first_name
                ? `${context.customer.first_name} ${context.customer.last_name || ""}`.trim()
                : "Customer",
            cus_email: context?.customer?.email || "customer@example.com",
            cus_add1: "Dhaka",
            cus_city: "Dhaka",
            cus_postcode: "1000",
            cus_country: "Bangladesh",
            cus_phone: context?.customer?.phone || "01700000000",
            shipping_method: "NO",
            product_name: "Order Payment",
            product_category: "General",
            product_profile: "general",
        })

        const response = await fetch(`${this.baseUrl}/gwprocess/v4/api.php`, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: params.toString(),
        })

        const data = await response.json()

        if (data.status !== "SUCCESS" || !data.GatewayPageURL) {
            throw new MedusaError(
                MedusaError.Types.UNEXPECTED_STATE,
                `SSLCommerz session failed: ${data.failedreason || "Unknown error"}`
            )
        }

        return {
            id: data.sessionkey || tran_id,
            data: {
                tran_id,
                sessionkey: data.sessionkey,
                gateway_url: data.GatewayPageURL,
                amount: Number(amount),
                currency_code: currency_code.toUpperCase(),
                status: "pending",
            },
        }
    }

    async validateTransaction(
        valId: string,
        expectedTranId?: string,
        expectedAmount?: number,
        expectedCurrency?: string
    ) {
        const url = new URL(`${this.baseUrl}/validator/api/validationserverAPI.php`)
        url.searchParams.set("val_id", valId)
        url.searchParams.set("store_id", this.options_.store_id)
        url.searchParams.set("store_passwd", this.options_.store_passwd)
        url.searchParams.set("format", "json")

        const response = await fetch(url.toString())
        const result = await response.json()

        const isValidStatus = result.status === "VALID" || result.status === "VALIDATED"
        const matchesTran = !expectedTranId || result.tran_id === expectedTranId
        const matchesAmount =
            expectedAmount === undefined ||
            Math.abs(Number(result.amount) - Number(expectedAmount)) < 0.01
        const matchesCurrency =
            !expectedCurrency ||
            String(result.currency || "").toUpperCase() === expectedCurrency.toUpperCase()

        return {
            valid: isValidStatus && matchesTran && matchesAmount && matchesCurrency,
            result,
        }
    }

    async authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
        const data = (input.data || {}) as Record<string, any>
        const valId = data.val_id as string | undefined

        if (valId) {
            const check = await this.validateTransaction(
                valId,
                data.tran_id,
                data.amount,
                data.currency_code
            )
            if (!check.valid) {
                return {
                    status: PaymentSessionStatus.ERROR,
                    data: { ...data, validation: check.result },
                }
            }
            return {
                status: PaymentSessionStatus.AUTHORIZED,
                data: { ...data, status: "authorized", validation: check.result },
            }
        }

        return {
            status: PaymentSessionStatus.PENDING,
            data,
        }
    }

    async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
        return { data: { ...(input.data || {}), status: "captured" } }
    }

    async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
        return { data: { ...(input.data || {}), status: "canceled" } }
    }

    async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
        return { data: input.data || {} }
    }

    async getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
        const status = (input.data as Record<string, any>)?.status
        if (status === "captured") return { status: PaymentSessionStatus.CAPTURED }
        if (status === "authorized") return { status: PaymentSessionStatus.AUTHORIZED }
        if (status === "canceled") return { status: PaymentSessionStatus.CANCELED }
        return { status: PaymentSessionStatus.PENDING }
    }

    async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
        const data = (input.data || {}) as Record<string, any>
        const validation = (data.validation || {}) as Record<string, any>
        const bankTranId = validation.bank_tran_id || data.bank_tran_id

        if (!bankTranId) {
            throw new MedusaError(
                MedusaError.Types.INVALID_DATA,
                "Cannot refund SSLCommerz payment: missing bank_tran_id from validation response"
            )
        }

        const url = new URL(`${this.baseUrl}/validator/api/merchantTransIDvalidationAPI.php`)
        url.searchParams.set("bank_tran_id", String(bankTranId))
        url.searchParams.set("refund_amount", Number(input.amount).toFixed(2))
        url.searchParams.set("refund_remarks", "Customer order refund")
        url.searchParams.set("store_id", this.options_.store_id)
        url.searchParams.set("store_passwd", this.options_.store_passwd)
        url.searchParams.set("v", "1")
        url.searchParams.set("format", "json")

        const response = await fetch(url.toString())
        const result = (await response.json()) as Record<string, any>

        if (result.status !== "success" && result.APIConnect !== "DONE") {
            throw new MedusaError(
                MedusaError.Types.UNEXPECTED_STATE,
                `SSLCommerz refund failed: ${result.errorReason || result.status || "Unknown error"}`
            )
        }

        return {
            data: {
                ...data,
                refund_ref_id: result.refund_ref_id,
                refund_status: result.status,
                refunded_amount: Number(input.amount),
                refund_response: result,
            },
        }
    }

    async retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
        return { data: input.data || {} }
    }

    async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
        return { data: { ...(input.data || {}), amount: input.amount } }
    }

    async getWebhookActionAndData(
        _payload: ProviderWebhookPayload["payload"]
    ): Promise<WebhookActionResult> {
        return { action: "not_supported" }
    }
}

export default SSLCommerzProviderService