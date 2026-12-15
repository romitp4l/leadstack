const jsonHeaders = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store"
};


/*
 * CORS
 *
 * Allow both the naked domain and www version.
 */
function corsHeaders(origin) {
  const allowedOrigins = [
    "https://purecashloan.com",
    "https://www.purecashloan.com"
  ];

  const allowed = allowedOrigins.includes(origin);

  return {
    "Access-Control-Allow-Origin": allowed ? origin : "null",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}


/*
 * Standard JSON response
 */
function response(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...jsonHeaders,
      ...corsHeaders(origin)
    }
  });
}


/*
 * Clean incoming values
 */
function clean(value) {
  if (value === undefined || value === null) {
    return "";
  }

  return String(value).trim();
}


/*
 * Convert numeric values safely
 */
function numberValue(value) {
  if (value === undefined || value === null || value === "") {
    return 0;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : 0;
}


/*
 * LeadStack documented required fields.
 */
function validateLead(data) {
  const required = [
    "loan_amount",
    "first_name",
    "last_name",
    "date_birth",
    "email",
    "post_code",
    "street",
    "city",
    "state",
    "mobile_phone",
    "home_phone",
    "residence_type",
    "income_source",
    "company_name",
    "job_title",
    "work_phone",
    "monthly_income",
    "income_payment_type",
    "next_pay_date",
    "second_pay_date",
    "pay_frequency",
    "social_security_number",
    "driver_license_number",
    "bank_name",
    "bank_account_number",
    "bank_aba",
    "bank_type",
    "military_active",
    "term_email",
    "term_sms"
  ];

  return required.filter((field) => {
    const value = data[field];

    if (value === undefined || value === null || value === "") {
      return true;
    }

    return false;
  });
}


export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";


    /*
     * CORS preflight
     */
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(origin)
      });
    }


    const url = new URL(request.url);


    /*
     * Health check
     */
    if (
      request.method === "GET" &&
      url.pathname === "/"
    ) {
      return response(
        {
          success: true,
          service: "PureCashLoan API",
          status: "online"
        },
        200,
        origin
      );
    }


    /*
     * Submit Lead
     */
    if (
      request.method === "POST" &&
      url.pathname === "/api/lead"
    ) {
      try {

        /*
         * Parse JSON sent by Blogger.
         */
        let data;

        try {
          data = await request.json();
        } catch {
          return response(
            {
              success: false,
              message: "Invalid JSON request"
            },
            400,
            origin
          );
        }


        /*
         * Validate required fields.
         */
        const missing = validateLead(data);

        if (missing.length > 0) {
          return response(
            {
              success: false,
              message: "Missing required fields",
              fields: missing
            },
            400,
            origin
          );
        }


        /*
         * Credentials are stored as
         * Cloudflare Worker Secrets.
         */
        const affId = env.LEADSTACK_AFF_ID;
        const ckmKey = env.LEADSTACK_CKM_KEY;

        if (!affId || !ckmKey) {
          console.error(
            "LeadStack credentials are not configured"
          );

          return response(
            {
              success: false,
              message: "Server configuration error"
            },
            500,
            origin
          );
        }


        /*
         * Build complete LeadStack payload.
         */
        const lead = {
          async: 1,

          aff_id: affId,
          ckm_key: ckmKey,

          sub_aff: clean(data.sub_aff),

          loan_amount: numberValue(data.loan_amount),

          title: clean(data.title),

          first_name: clean(data.first_name),
          last_name: clean(data.last_name),

          date_birth: clean(data.date_birth),

          email: clean(data.email),
          post_code: clean(data.post_code),

          house_number: clean(data.house_number),
          street: clean(data.street),
          city: clean(data.city),
          state: clean(data.state),

          mobile_phone: clean(data.mobile_phone),
          home_phone: clean(data.home_phone),

          residence_type: clean(data.residence_type),
          move_here_date: clean(data.move_here_date),

          income_source: clean(data.income_source),
          employment_started: clean(data.employment_started),

          company_name: clean(data.company_name),
          job_title: clean(data.job_title),
          work_phone: clean(data.work_phone),

          monthly_income: numberValue(data.monthly_income),

          income_payment_type:
            clean(data.income_payment_type),

          next_pay_date:
            clean(data.next_pay_date),

          second_pay_date:
            clean(data.second_pay_date),

          pay_frequency:
            clean(data.pay_frequency),

          social_security_number:
            clean(data.social_security_number),

          driver_license_number:
            clean(data.driver_license_number),

          bank_name:
            clean(data.bank_name),

          bank_account_number:
            clean(data.bank_account_number),

          bank_aba:
            clean(data.bank_aba),

          bank_start:
            clean(data.bank_start),

          bank_type:
            clean(data.bank_type),

          military_active:
            numberValue(data.military_active),

          term_email:
            numberValue(data.term_email),

          term_sms:
            numberValue(data.term_sms),

          user_agent:
            request.headers.get("User-Agent") || "",

          ip:
            request.headers.get("CF-Connecting-IP") || "",

          website:
            "purecashloan.com",

          approximate_credit_score:
            clean(data.approximate_credit_score),

          min_price:
            data.min_price !== undefined &&
            data.min_price !== ""
              ? numberValue(data.min_price)
              : undefined
        };


        /*
         * Send lead to LeadStack.
         *
         * The API documentation supplied does not explicitly
         * state the Content-Type, so this keeps the JSON format
         * used by the current integration until verified.
         */
        const leadResponse = await fetch(
          `${env.LEADSTACK_API_URL}/api/lead`,
          {
            method: "POST",

            headers: {
              "Content-Type": "application/json",
              "Accept": "application/json"
            },

            body: JSON.stringify(lead)
          }
        );


        const resultText =
          await leadResponse.text();

        let result;

        try {
          result = JSON.parse(resultText);
        } catch {
          result = {
            success: false,
            message: "Invalid response from LeadStack"
          };
        }


        /*
         * LeadStack async success response.
         *
         * IMPORTANT:
         * code means the lead was received/queued.
         * It is NOT the final accept/decline result.
         */
        if (
          result.success === true &&
          result.code
        ) {
          return response(
            {
              success: true,
              message:
                result.message || "Success",
              code: result.code
            },
            200,
            origin
          );
        }


        /*
         * LeadStack validation/error response.
         */
        return response(
          {
            success: false,

            message:
              result.message ||
              "Lead submission failed",

            errors:
              result.errors || [],

            price:
              result.price !== undefined
                ? result.price
                : null,

            reject_price:
              result.reject_price !== undefined
                ? result.reject_price
                : null
          },

          leadResponse.status >= 400
            ? leadResponse.status
            : 400,

          origin
        );


      } catch (error) {

        console.error(
          "Lead submission error:",
          error
        );

        return response(
          {
            success: false,
            message:
              "Unable to submit application"
          },
          500,
          origin
        );
      }
    }


    /*
     * Check LeadStack lead status.
     */
    if (
      request.method === "POST" &&
      url.pathname === "/api/status"
    ) {
      try {

        let data;

        try {
          data = await request.json();
        } catch {
          return response(
            {
              success: false,
              message: "Invalid JSON request"
            },
            400,
            origin
          );
        }


        if (!clean(data.code)) {
          return response(
            {
              success: false,
              message: "Missing lead code"
            },
            400,
            origin
          );
        }


        const statusResponse = await fetch(
          `${env.LEADSTACK_API_URL}/api/status`,
          {
            method: "POST",

            headers: {
              "Content-Type": "application/json",
              "Accept": "application/json"
            },

            body: JSON.stringify({
              aff_id:
                env.LEADSTACK_AFF_ID,

              ckm_key:
                env.LEADSTACK_CKM_KEY,

              code:
                clean(data.code)
            })
          }
        );


        const text =
          await statusResponse.text();

        let result;

        try {
          result = JSON.parse(text);
        } catch {
          result = {
            success: false,
            message:
              "Invalid status response"
          };
        }


        return response(
          {
            success:
              result.success === true,

            status:
              result.status || null,

            message:
              result.message || null,

            price:
              result.price !== undefined
                ? result.price
                : null,

            redirect_url:
              result.redirect_url || null
          },

          statusResponse.status,

          origin
        );


      } catch (error) {

        console.error(
          "Status error:",
          error
        );

        return response(
          {
            success: false,
            message:
              "Unable to check lead status"
          },
          500,
          origin
        );
      }
    }


    /*
     * Unknown route.
     */
    return response(
      {
        success: false,
        message: "Not found"
      },
      404,
      origin
    );
  }
};