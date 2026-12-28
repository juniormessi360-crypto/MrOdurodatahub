export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }

  try {
    const { reference, phone, phoneNumber, network, bundle, size, plan } = req.body || {};
    const recipient = phone || phoneNumber;
    const selectedBundle = bundle || size || plan;

    if (!reference || !recipient || !network || !selectedBundle) {
      return res.status(400).json({ success: false, message: "Missing order details" });
    }

    // 1. Verify payment with Paystack
    const paystackRes = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: {
          Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        },
      }
    );

    const paystackData = await paystackRes.json();

    if (!paystackData.status || paystackData.data.status !== "success") {
      return res.status(400).json({ success: false, message: "Payment not verified" });
    }

    // 2. Send data through Data Hub GH
    const dataRes = await fetch(process.env.DATAHUB_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.DATAHUB_API_KEY}`,
        "x-api-key": process.env.DATAHUB_API_KEY,
      },
      body: JSON.stringify({
        reference,
        phone: recipient,
        phoneNumber: recipient,
        network,
        bundle: selectedBundle,
        size: selectedBundle,
        plan: selectedBundle,
      }),
    });

    const dataResult = await dataRes.json().catch(() => ({}));

    if (!dataRes.ok) {
      return res.status(400).json({
        success: false,
        message: "Payment received, but data delivery failed",
        details: dataResult,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Payment verified and data sent",
      details: dataResult,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server error" });
  }
}
