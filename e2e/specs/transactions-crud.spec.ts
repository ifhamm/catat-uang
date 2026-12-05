import { test, expect } from '../fixtures/base.fixture';

test.describe('Transaction CRUD and Undo lifecycle', () => {
  test('validates empty amount, creates a manual expense, shows Undo toast, and persists across reload @crud', async ({
    dashboardPage,
    transactionModal,
    historyPage,
    e2eData,
    page,
  }) => {
    const description = e2eData.tagDescription('Ojek ke kantor');

    await dashboardPage.goto();
    await dashboardPage.expectLoaded();

    // Opening manual expense modal and submitting empty amount should trigger client validation
    await dashboardPage.openQuickExpense();
    await transactionModal.expectOpen('Catatan baru');
    await transactionModal.save();
    await expect(transactionModal.errorAlert).toHaveText(
      'Nominal transaksi harus lebih dari Rp0'
    );

    // Fill valid transaction details and save
    await transactionModal.fillTransaction({
      amount: 45000,
      category: 'Transportasi',
      description,
    });
    await transactionModal.save();
    await transactionModal.expectClosed();

    // 8-second Undo toast should confirm saved amount and description
    await expect(dashboardPage.undoToast).toBeVisible();
    await expect(dashboardPage.undoToast).toContainText('Rp 45.000');
    await expect(dashboardPage.undoToast).toContainText(description);

    // Navigate to History and verify filter tabs
    await dashboardPage.openHistory();
    await historyPage.expectTransactionVisible(description, '-Rp 45.000');

    await historyPage.filterBy('EXPENSE');
    await historyPage.expectTransactionVisible(description, '-Rp 45.000');

    await historyPage.filterBy('INCOME');
    await historyPage.expectTransactionHidden(description);

    // Verify database persistence across a full page reload
    await page.reload();
    await dashboardPage.openHistory();
    await historyPage.expectTransactionVisible(description, '-Rp 45.000');
  });

  test('edits and soft-deletes a seeded transaction from History @crud', async ({
    dashboardPage,
    transactionModal,
    historyPage,
    e2eData,
  }) => {
    const initialLabel = 'Makan siang awal';
    const seeded = await e2eData.seedTransaction({
      type: 'EXPENSE',
      amount_idr: 35000,
      category: 'Makan dan minum',
      description: initialLabel,
    });
    const updatedDescription = e2eData.tagDescription('Belanja bulanan revisi');

    await dashboardPage.goto();
    await dashboardPage.openHistory();
    await historyPage.expectTransactionVisible(seeded.description ?? initialLabel, '-Rp 35.000');

    // Open detail dialog and transition to edit modal
    await historyPage.openDetail(seeded.description ?? initialLabel);
    await historyPage.editSelected();
    await transactionModal.expectOpen();

    await transactionModal.fillTransaction({
      amount: 72500,
      category: 'Belanja',
      description: updatedDescription,
    });
    await transactionModal.save();
    await transactionModal.expectClosed();

    await historyPage.expectTransactionVisible(updatedDescription, '-Rp 72.500');

    // Soft-delete from detail dialog and confirm it is removed from History
    await historyPage.openDetail(updatedDescription);
    await historyPage.deleteSelected();
    await historyPage.expectTransactionHidden(updatedDescription);

    // Confirm optimistic concurrency version bump and soft-delete timestamp in Supabase
    const records = await e2eData.listTaggedTransactions();
    expect(records).toHaveLength(1);
    expect(records[0]?.amount_idr).toBe(72500);
    expect(records[0]?.category).toBe('Belanja');
    expect(records[0]?.version).toBe(3);
    expect(records[0]?.deleted_at).not.toBeNull();
  });

  test('reverts a newly created income transaction via the Undo toast @crud', async ({
    dashboardPage,
    transactionModal,
    historyPage,
    e2eData,
  }) => {
    const description = e2eData.tagDescription('Desain logo batal');

    await dashboardPage.goto();
    await dashboardPage.openQuickIncome();
    await transactionModal.expectOpen('Catatan baru');

    await transactionModal.fillTransaction({
      amount: 150000,
      category: 'Freelance',
      description,
    });
    await transactionModal.save();
    await transactionModal.expectClosed();

    // Trigger Undo within the toast window
    await expect(dashboardPage.undoToast).toBeVisible();
    await dashboardPage.undoButton.click();
    await expect(dashboardPage.undoToast).toBeHidden();

    // Transaction should no longer appear in History and must be soft-deleted in Supabase
    await dashboardPage.openHistory();
    await historyPage.expectTransactionHidden(description);

    const records = await e2eData.listTaggedTransactions();
    expect(records).toHaveLength(1);
    expect(records[0]?.deleted_at).not.toBeNull();
  });

  test('parses Indonesian natural language via Quick Text and saves draft @crud', async ({
    dashboardPage,
    quickTextModal,
    transactionModal,
    historyPage,
    e2eData,
  }) => {
    const naturalText = e2eData.tagDescription('Kopi susu 28rb');

    await dashboardPage.goto();
    await dashboardPage.openQuickText();
    await quickTextModal.expectOpen();
    await quickTextModal.submitText(naturalText, 'EXPENSE');

    // Draft modal should open pre-populated with parsed nominal and description
    await transactionModal.expectOpen('Draf dari tulisan');
    await expect(transactionModal.amountInput).toHaveValue('28.000');
    await expect(transactionModal.descriptionInput).toHaveValue(naturalText);

    await transactionModal.save();
    await transactionModal.expectClosed();

    await dashboardPage.openHistory();
    await historyPage.expectTransactionVisible(naturalText, '-Rp 28.000');
  });
});
