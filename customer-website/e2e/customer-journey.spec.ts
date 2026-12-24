import { expect, test, type Page } from '@playwright/test';
import {
  BOCCA_RESTAURANT_ID,
  MOCK_OTP_CODE,
  SupabaseMockController,
} from './support/supabaseMock';

const COLD_COFFEE_ID = '30000000-0000-4000-8000-000000000011';
const CROISSANT_ID = '30000000-0000-4000-8000-000000000001';
const BURGER_SOLD_OUT_ID = '30000000-0000-4000-8000-000000000010';

async function assertNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
}

test.describe('Bocca Cafe Customer Website E2E', () => {
  test('full customer journey: QR, menu, persistent cart, OTP + WhatsApp uniqueness, checkout failure recovery, realtime tracking, waiter call, complaint, and account management', async ({
    page,
    browser,
  }) => {
    const mock = new SupabaseMockController();
    await mock.install(page);

    // -------------------------------------------------------------------------
    // 1. QR Directory (/qr) generates valid table links and renders QR codes
    // -------------------------------------------------------------------------
    await page.goto('/qr');
    await expect(
      page.getByRole('heading', { name: /Bocca Cafe — Table QR Codes/i })
    ).toBeVisible();
    await assertNoHorizontalOverflow(page);

    for (let t = 1; t <= 8; t += 1) {
      const card = page.getByTestId(`qr-table-card-${t}`);
      await expect(card).toBeVisible();
      await expect(card).toContainText(`Table ${t}`);
      await expect(card).toContainText(
        `/?restaurant=${BOCCA_RESTAURANT_ID}&table=${t}`
      );
      const qrImg = card.locator(`img[alt="QR code for Table ${t}"]`);
      await expect(qrImg).toHaveAttribute('src', /^data:image\/png;base64,/);
    }

    // Verify custom table generator updates live
    await page.locator('#custom-table-number').fill('9');
    await expect(
      page.locator('img[alt="Custom QR code for Table 9"]')
    ).toHaveAttribute('src', /^data:image\/png;base64,/);

    // Open Table 3 menu directly via the generated QR link
    await page
      .getByTestId('qr-table-card-3')
      .getByRole('link', { name: /Open Menu/i })
      .click();
    await expect(page).toHaveURL(
      new RegExp(`\\?restaurant=${BOCCA_RESTAURANT_ID}&table=3`)
    );

    // -------------------------------------------------------------------------
    // 2. Branded Menu, History, Today's Specials, Sections, INR & Sold-Out Item
    // -------------------------------------------------------------------------
    await expect(
      page.getByRole('heading', { name: 'Bocca Cafe', level: 1 })
    ).toBeVisible();
    await expect(page.getByText(/Freshly Brewed · Table #3/i)).toBeVisible();
    await expect(
      page.getByText(/Founded in Kharvela Nagar, Bhubaneswar, Bocca Cafe/i)
    ).toBeVisible();

    const specialsSection = page.locator(
      'section[aria-labelledby="todays-specials-heading"]'
    );
    await expect(specialsSection).toBeVisible();
    await expect(specialsSection).toContainText('Avocado Sourdough Toast');
    await expect(specialsSection).toContainText('Margherita Wood-Fired Pizza');
    await expect(specialsSection).toContainText('Bocca Signature Cold Coffee');
    await expect(specialsSection).toContainText('Blueberry Cheesecake');

    for (const sectionName of [
      'Breakfast',
      'Mains & Lunch',
      'Snacks',
      'Drinks',
      'Desserts',
    ]) {
      await expect(
        page.getByRole('heading', { name: sectionName, exact: true })
      ).toBeVisible();
    }

    await expect(page.getByText('₹195').first()).toBeVisible();

    // Sold-out Crispy Chicken Burger is greyed out and cannot be added
    const soldOutCard = page.getByTestId(`menu-item-card-${BURGER_SOLD_OUT_ID}`);
    await expect(soldOutCard).toHaveAttribute('data-available', 'false');
    await expect(soldOutCard).toContainText('Crispy Chicken Burger');
    const soldOutButton = soldOutCard.getByRole('button', { name: /Sold Out/i });
    await expect(soldOutButton).toBeDisabled();
    await assertNoHorizontalOverflow(page);

    // Call Waiter is reachable from Menu screen
    await expect(
      page.getByRole('button', { name: /Call Waiter/i })
    ).toBeVisible();

    // -------------------------------------------------------------------------
    // 3. Unauthenticated Cart +/-, Kitchen Note, Floating Bar & Reload Persist
    // -------------------------------------------------------------------------
    const drinksSection = page.locator('section[aria-labelledby="section-Drinks"]');
    const coldCoffeeCard = drinksSection.getByTestId(
      `menu-item-card-${COLD_COFFEE_ID}`
    );
    await coldCoffeeCard
      .getByRole('button', { name: /Add Bocca Signature Cold Coffee to cart/i })
      .click();
    await coldCoffeeCard
      .getByRole('button', {
        name: /Increase Bocca Signature Cold Coffee quantity/i,
      })
      .click();

    const breakfastSection = page.locator(
      'section[aria-labelledby="section-Breakfast"]'
    );
    const croissantCard = breakfastSection.getByTestId(
      `menu-item-card-${CROISSANT_ID}`
    );
    await croissantCard
      .getByRole('button', { name: /Add Classic Butter Croissant to cart/i })
      .click();

    const floatingBar = page.getByTestId('floating-cart-bar');
    await expect(floatingBar).toBeVisible();
    await expect(floatingBar).toContainText('3 items');
    await expect(floatingBar).toContainText('₹535');

    // Open cart drawer, edit kitchen note, decrement croissant, then reload
    await floatingBar.getByRole('button', { name: /View Cart \/ Order/i }).click();
    const drawer = page.getByTestId('cart-drawer');
    await expect(drawer).toBeVisible();
    await drawer.locator('#cart-kitchen-note').fill('Less ice, warm croissant');
    await drawer
      .getByRole('button', { name: /Decrease Classic Butter Croissant quantity/i })
      .click();
    await expect(drawer).toContainText('2 items');
    await expect(drawer).toContainText('₹390');

    // Full page reload must preserve cart items, total, table, and kitchen note
    await page.reload();
    await expect(page.getByTestId('floating-cart-bar')).toContainText('2 items');
    await expect(page.getByTestId('floating-cart-bar')).toContainText('₹390');
    await page
      .getByTestId('floating-cart-bar')
      .getByRole('button', { name: /View Cart \/ Order/i })
      .click();
    await expect(page.locator('#cart-kitchen-note')).toHaveValue(
      'Less ice, warm croissant'
    );

    // -------------------------------------------------------------------------
    // 4a. Place Order triggers Email OTP Registration + 15% WhatsApp Coupon
    // -------------------------------------------------------------------------
    await page
      .getByTestId('cart-drawer')
      .getByRole('button', { name: /Place Order/i })
      .click();

    const authDialog = page.getByRole('dialog');
    await expect(authDialog).toBeVisible();
    await expect(authDialog).toContainText(/15% First-Order Welcome Offer/i);

    await authDialog.locator('#auth-name').fill('Aarav Patnaik');
    await authDialog.locator('#auth-phone').fill('9876543210');
    await authDialog.locator('#auth-email').fill('aarav@gmail.com');
    await authDialog.locator('#auth-whatsapp').fill('9876543210');
    await authDialog.locator('#auth-privacy-checkbox').check();
    await authDialog
      .getByRole('button', { name: /Send Email OTP & Continue/i })
      .click();

    await authDialog.locator('#auth-otp-code').fill(MOCK_OTP_CODE);
    await authDialog
      .getByRole('button', { name: /Verify OTP & Continue/i })
      .click();

    await expect(page).toHaveURL(/\/checkout$/);
    await assertNoHorizontalOverflow(page);

    // -------------------------------------------------------------------------
    // 4b. Non-digit WhatsApp ("abc") rejected immediately; trunk-prefixed
    //     09876543210 rejected as WHATSAPP_ALREADY_USED, persists across
    //     AuthContext updates, and recovers smoothly without re-OTP
    // -------------------------------------------------------------------------
    const secondContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const page2 = await secondContext.newPage();
    await mock.install(page2);

    await page2.goto(`/?restaurant=${BOCCA_RESTAURANT_ID}&table=4`);
    await page2
      .locator('section[aria-labelledby="section-Drinks"]')
      .getByTestId(`menu-item-card-${COLD_COFFEE_ID}`)
      .getByRole('button', { name: /Add Bocca Signature Cold Coffee to cart/i })
      .click();
    await page2
      .getByTestId('floating-cart-bar')
      .getByRole('button', { name: /View Cart \/ Order/i })
      .click();
    await page2
      .getByTestId('cart-drawer')
      .getByRole('button', { name: /Place Order/i })
      .click();

    const authDialog2 = page2.getByRole('dialog');
    await authDialog2.locator('#auth-name').fill('Priya Dash');
    await authDialog2.locator('#auth-phone').fill('9876500001');
    await authDialog2.locator('#auth-email').fill('priya@gmail.com');
    await authDialog2.locator('#auth-whatsapp').fill('abc');
    await authDialog2.locator('#auth-privacy-checkbox').check();
    await authDialog2
      .getByRole('button', { name: /Send Email OTP & Continue/i })
      .click();

    // Non-digit WhatsApp rejected immediately before sending OTP
    await expect(authDialog2.getByRole('alert')).toContainText(
      /Check Your Phone Number/i
    );
    await expect(authDialog2.locator('#auth-otp-code')).toHaveCount(0);

    // Trunk-prefixed 09876543210 normalizes to +919876543210 -> WHATSAPP_ALREADY_USED
    await authDialog2.locator('#auth-whatsapp').fill('09876543210');
    await authDialog2
      .getByRole('button', { name: /Send Email OTP & Continue/i })
      .click();

    await authDialog2.locator('#auth-otp-code').fill(MOCK_OTP_CODE);
    await authDialog2
      .getByRole('button', { name: /Verify OTP & Continue/i })
      .click();

    await expect(authDialog2.getByRole('alert')).toContainText(
      /WhatsApp Number Already Used/i
    );
    await expect(authDialog2).toContainText(/OTP Verified/i);

    // Confirm banner remains visible after AuthContext async refresh settles
    await page2.waitForTimeout(250);
    await expect(authDialog2.getByRole('alert')).toContainText(
      /WhatsApp Number Already Used/i
    );

    const rpcCountBeforeRecovery = mock.rpcCalls.length;
    await authDialog2
      .getByRole('button', { name: /Clear WhatsApp Field/i })
      .click();
    await authDialog2
      .getByRole('button', { name: /Save Profile & Continue/i })
      .click();

    await expect(page2).toHaveURL(/\/checkout$/);
    // Verify no second OTP was needed and no coupon was granted to Priya
    expect(mock.rpcCalls.length).toBe(rpcCountBeforeRecovery + 1);
    const priyaCustomer = mock.customers.find(
      (c) => c.email === 'priya@gmail.com'
    );
    expect(priyaCustomer).toBeTruthy();
    expect(priyaCustomer?.coupon_claimed).toBe(false);
    expect(
      mock.coupons.filter((c) => c.customer_id === priyaCustomer?.id)
    ).toHaveLength(0);
    await secondContext.close();

    // -------------------------------------------------------------------------
    // 5. Checkout 15% Discount, UPI Failure -> Reload Preservation -> Pay by Cash
    // -------------------------------------------------------------------------
    await expect(page.getByText(/15% WhatsApp Welcome Coupon/i)).toBeVisible();
    await expect(page.getByText('-₹58.50')).toBeVisible();
    await expect(page.getByText('₹331.50').first()).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Call Waiter/i })
    ).toBeVisible();

    await page.getByRole('button', { name: /^UPI/i }).click();
    await page
      .getByRole('button', { name: /Simulate Payment Failure/i })
      .click();
    await page
      .getByRole('button', { name: /Place Order • ₹331\.50/i })
      .click();

    await expect(page.getByRole('alert')).toContainText(
      /UPI Payment Failed — Order Saved/i
    );
    await expect(
      page.getByRole('heading', { name: 'Order #BC-1001' })
    ).toBeVisible();

    const placeOrderRpcCountBeforeReload = mock.rpcCalls.filter(
      (r) => r.name === 'place_customer_order'
    ).length;
    expect(placeOrderRpcCountBeforeReload).toBe(1);

    // Reload /checkout -> preserved order survives via sessionStorage
    await page.reload();
    await expect(page.getByRole('alert')).toContainText(
      /Payment Not Completed — Order Preserved/i
    );
    await expect(
      page.getByRole('heading', { name: 'Order #BC-1001' })
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Retry Payment/i })
    ).toBeVisible();

    await page.getByRole('button', { name: /Pay by Cash Instead/i }).click();

    // Should NOT duplicate place_customer_order
    expect(
      mock.rpcCalls.filter((r) => r.name === 'place_customer_order')
    ).toHaveLength(1);
    expect(
      mock.rpcCalls.filter((r) => r.name === 'switch_order_to_cash')
    ).toHaveLength(1);

    await expect(
      page.getByRole('heading', { name: /Order #BC-1001 Sent to Kitchen!/i })
    ).toBeVisible();
    const receipt = page.locator(
      'section[aria-label="Itemized Cafe Bill Receipt"]'
    );
    await expect(receipt).toBeVisible();
    await expect(receipt).toContainText('Payment Pending');
    await expect(receipt).toContainText('Cash');
    await expect(receipt).toContainText('₹331.50');
    await expect(receipt).toContainText('BILL-1001');

    // Route to Live Order Tracking
    await page.getByRole('link', { name: /Track Live Order Status/i }).click();
    await expect(page).toHaveURL(/\/orders\/.+/);
    await assertNoHorizontalOverflow(page);

    const createdOrder = mock.orders[0];
    expect(createdOrder).toBeTruthy();

    // -------------------------------------------------------------------------
    // 6. Realtime Order Updates (received -> preparing -> ready -> served)
    // -------------------------------------------------------------------------
    const timeline = page.locator('ol[aria-label="4-step order progress"]');
    await expect(timeline.locator('li[aria-current="step"]')).toContainText(
      'Order Received'
    );

    mock.pushOrderStatus(createdOrder.id, 'preparing');
    await expect(timeline.locator('li[aria-current="step"]')).toContainText(
      'Preparing'
    );

    mock.pushOrderStatus(createdOrder.id, 'ready');
    await expect(timeline.locator('li[aria-current="step"]')).toContainText(
      'Ready'
    );

    mock.pushOrderStatus(createdOrder.id, 'served');
    await expect(timeline.locator('li[aria-current="step"]')).toContainText(
      'Served'
    );
    await expect(timeline).toContainText('Completed');

    // -------------------------------------------------------------------------
    // 7. Call Waiter from Tracking Screen + Live Realtime "Help is coming!"
    // -------------------------------------------------------------------------
    await page.getByRole('button', { name: /Call Waiter/i }).click();
    const waiterDialog = page.getByRole('dialog', { name: /Call Waiter/i });
    await expect(waiterDialog).toBeVisible();
    await expect(waiterDialog).toContainText(/Table 3/i);

    await waiterDialog.getByRole('button', { name: /^Bill/i }).click();
    await waiterDialog
      .locator('#waiter-request-note')
      .fill('Printed copy please');
    await waiterDialog
      .getByRole('button', { name: /Send Waiter Request/i })
      .click();

    await expect(waiterDialog).toContainText('Waiter Notified');
    await expect(waiterDialog).toContainText('Table 3');

    const serviceReq = mock.serviceRequests[0];
    expect(serviceReq).toBeTruthy();
    expect(serviceReq.reason).toBe('bill');
    expect(serviceReq.table_number).toBe('3');

    // Close modal while request is open, accept it while closed, then reopen -> refreshes to "Help is coming!"
    await waiterDialog
      .getByRole('button', { name: /Close Call Waiter modal/i })
      .click();
    await expect(waiterDialog).toBeHidden();

    mock.pushServiceRequestStatus(serviceReq.id, 'accepted');

    await page.getByRole('button', { name: /Call Waiter/i }).click();
    await expect(waiterDialog).toBeVisible();
    await expect(waiterDialog).toContainText('Help is coming!');

    // Verify Send Another Request + live Realtime push while open also transitions to "Help is coming!"
    await waiterDialog
      .getByRole('button', { name: /Send Another Request/i })
      .click();
    await waiterDialog.getByRole('button', { name: /^Water/i }).click();
    await waiterDialog
      .getByRole('button', { name: /Send Waiter Request/i })
      .click();
    await expect(waiterDialog).toContainText('Waiter Notified');

    const secondServiceReq = mock.serviceRequests[1];
    expect(secondServiceReq).toBeTruthy();
    mock.pushServiceRequestStatus(secondServiceReq.id, 'accepted');
    await expect(waiterDialog).toContainText('Help is coming!');

    await waiterDialog.getByRole('button', { name: /^Done$/i }).click();
    await expect(waiterDialog).toBeHidden();

    // -------------------------------------------------------------------------
    // 8. Order-Linked Complaint Submission & Confirmation
    // -------------------------------------------------------------------------
    const complaintSection = page.locator(
      'section[aria-label="Order Issue or Complaint"]'
    );
    await complaintSection
      .locator('textarea')
      .fill('Cold coffee could use a bit more ice.');
    await complaintSection
      .getByRole('button', { name: /Submit Complaint/i })
      .click();

    await expect(complaintSection).toContainText(
      /Complaint received — our team has been notified/i
    );
    await expect(complaintSection).toContainText(
      'Cold coffee could use a bit more ice.'
    );
    expect(mock.complaints).toHaveLength(1);
    expect(mock.complaints[0].order_id).toBe(createdOrder.id);

    // -------------------------------------------------------------------------
    // 9. Account Management: Past Orders/Bills, Fresh OTP, No Second Coupon
    // -------------------------------------------------------------------------
    await page.getByRole('link', { name: /Customer Account/i }).click();
    await expect(page).toHaveURL(/\/account$/);
    await assertNoHorizontalOverflow(page);

    // Call Waiter reachable on Account screen too
    await expect(
      page.getByRole('button', { name: /Call Waiter/i })
    ).toBeVisible();

    const orderCard = page.getByTestId('account-order-card-BC-1001');
    await expect(orderCard).toBeVisible();
    await expect(orderCard).toContainText('Served');
    await expect(orderCard).toContainText('₹331.50');
    await orderCard.getByRole('button', { name: /View Bill/i }).click();
    await expect(
      orderCard.locator('section[aria-label="Itemized Cafe Bill Receipt"]')
    ).toContainText('BILL-1001');

    // Non-digit WhatsApp rejected immediately on AccountPage too
    await page.locator('#account-whatsapp').fill('abc');
    await page.getByRole('button', { name: /Save Profile/i }).click();
    await expect(page.getByRole('alert')).toContainText(
      /Check Your Phone Number/i
    );

    // Fresh OTP required when changing WhatsApp number, and never grants a 2nd coupon
    await page.locator('#account-whatsapp').fill('9876543299');
    await page.getByRole('button', { name: /Save Profile/i }).click();
    await expect(page.getByText(/Verify Email OTP to Save Changes/i)).toBeVisible();
    await page.locator('#profile-otp-input').fill(MOCK_OTP_CODE);
    await page
      .getByRole('button', { name: /Verify OTP & Save Profile/i })
      .click();

    await expect(
      page.getByText(/WhatsApp number verified and updated/i)
    ).toBeVisible();

    // Fresh OTP required when changing Email
    await page.locator('#account-email').fill('aarav.new@gmail.com');
    await page.getByRole('button', { name: /Save Profile/i }).click();
    await expect(page.getByText(/Verify Email OTP to Save Changes/i)).toBeVisible();
    await page.locator('#profile-otp-input').fill(MOCK_OTP_CODE);
    await page
      .getByRole('button', { name: /Verify OTP & Save Profile/i })
      .click();

    await expect(
      page.getByText(/Your verified email and profile details have been updated/i)
    ).toBeVisible();
    await expect(page.getByText('aarav.new@gmail.com')).toBeVisible();

    // Only 1 coupon ever issued for Aarav's customer account
    const aaravCustomer = mock.customers.find(
      (c) => c.email === 'aarav.new@gmail.com'
    );
    expect(aaravCustomer).toBeTruthy();
    expect(
      mock.coupons.filter((c) => c.customer_id === aaravCustomer?.id)
    ).toHaveLength(1);
  });

  test('cancelled order status renders distinct cancelled state in live tracking', async ({
    page,
  }) => {
    const mock = new SupabaseMockController();
    await mock.install(page);

    await page.goto(`/?restaurant=${BOCCA_RESTAURANT_ID}&table=2`);
    await page
      .locator('section[aria-labelledby="section-Drinks"]')
      .getByTestId(`menu-item-card-${COLD_COFFEE_ID}`)
      .getByRole('button', { name: /Add Bocca Signature Cold Coffee to cart/i })
      .click();
    await page
      .getByTestId('floating-cart-bar')
      .getByRole('button', { name: /View Cart \/ Order/i })
      .click();
    await page
      .getByTestId('cart-drawer')
      .getByRole('button', { name: /Place Order/i })
      .click();

    const authDialog = page.getByRole('dialog');
    await authDialog.locator('#auth-name').fill('Sana Mohanty');
    await authDialog.locator('#auth-phone').fill('9876511111');
    await authDialog.locator('#auth-email').fill('sana@gmail.com');
    await authDialog.locator('#auth-privacy-checkbox').check();
    await authDialog
      .getByRole('button', { name: /Send Email OTP & Continue/i })
      .click();
    await authDialog.locator('#auth-otp-code').fill(MOCK_OTP_CODE);
    await authDialog
      .getByRole('button', { name: /Verify OTP & Continue/i })
      .click();

    await expect(page).toHaveURL(/\/checkout$/);
    await page.getByRole('button', { name: /^Cash/i }).click();
    await page.getByRole('button', { name: /Place Order • ₹195/i }).click();
    await page.getByRole('link', { name: /Track Live Order Status/i }).click();

    const order = mock.orders[0];
    mock.pushOrderStatus(order.id, 'cancelled');

    await expect(page.getByRole('heading', { name: 'Order Cancelled' })).toBeVisible();
    await expect(
      page.getByText(/no longer being prepared in the kitchen/i)
    ).toBeVisible();
  });

  // ---------------------------------------------------------------------------
  // 10. Throttled slow-network pass + image fallback on mobile 390x844
  // ---------------------------------------------------------------------------
  test('throttled slow-network pass loads menu, falls back to local SVG images, and completes cart flow with zero horizontal overflow', async ({
    page,
  }) => {
    const mock = new SupabaseMockController({
      latencyMs: 120,
      blockExternalImages: true,
    });
    await mock.install(page);

    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 150,
      downloadThroughput: (400 * 1024) / 8,
      uploadThroughput: (200 * 1024) / 8,
    });

    await page.goto(`/?restaurant=${BOCCA_RESTAURANT_ID}&table=5`);
    await expect(
      page.getByRole('heading', { name: 'Bocca Cafe', level: 1 })
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/Freshly Brewed · Table #5/i)).toBeVisible();

    // Verify external images fell back cleanly to local SVGs without broken image icons
    const coldCoffeeImg = page
      .locator('section[aria-labelledby="section-Drinks"]')
      .getByTestId(`menu-item-card-${COLD_COFFEE_ID}`)
      .locator('img');
    await coldCoffeeImg.scrollIntoViewIfNeeded();
    await expect(coldCoffeeImg).toHaveAttribute(
      'src',
      /\/assets\/fallback-dish\.svg$/
    );

    const headerLogo = page.locator('header img[alt="Bocca Cafe logo"]');
    await expect(headerLogo).toHaveAttribute('src', /\/assets\/bocca-logo\.svg$/);

    // Complete browsing and cart flow on slow network
    await page
      .locator('section[aria-labelledby="section-Drinks"]')
      .getByTestId(`menu-item-card-${COLD_COFFEE_ID}`)
      .getByRole('button', { name: /Add Bocca Signature Cold Coffee to cart/i })
      .click();
    await expect(page.getByTestId('floating-cart-bar')).toContainText('1 item');
    await expect(page.getByTestId('floating-cart-bar')).toContainText('₹195');

    await assertNoHorizontalOverflow(page);
  });
});
