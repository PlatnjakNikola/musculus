import { expect } from '@playwright/test';
import { bezCitata, klupa, ocijeni, odradjen, prvaPitanja, test, upisi } from './pomoc';

test('a new person meets the rank after the first workout and the league after the third', async ({ page }) => {
  test.setTimeout(120_000);
  await bezCitata(page);
  await prvaPitanja(page);
  const zakljucano = page.locator('.zakljucano');

  await test.step('before the first workout: one thing on each screen', async () => {
    await expect(page.getByRole('link', { name: /^Strength rank/ })).toHaveCount(0);
    await expect(page.locator('.nagrade')).toContainText('First workout');
    await page.goto('/profil');
    await expect(page.locator('.znacke-mreza li')).toHaveText([/First workout/]);
    await page.goto('/liga');
    await expect(zakljucano).toContainText('The league opens after 3 workouts');
    await expect(zakljucano.getByRole('img', { name: '0 of 3 workouts done' })).toBeVisible();
    await expect(page.locator('.liga-hero')).toHaveCount(0);
    await page.goto('/napredak');
    await expect(zakljucano).toContainText('Your rank comes after your first workout');
    await expect(page.getByRole('tab')).toHaveCount(0);
    // The weight can be logged without a single workout, and the rank stays where it was.
    await zakljucano.getByRole('button', { name: 'Log your weight' }).click();
    await expect(page.getByRole('tab', { name: 'Body' })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('tab', { name: 'Strength' }).click();
    await expect(zakljucano).toContainText('Your rank comes after your first workout');
  });

  await test.step('after one: the rank, and how far the league is', async () => {
    await odradjen(page, 5, 60);
    await page.goto('/kraj/1');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.locator('.rang-nakon')).toContainText('2 more workouts');
    await expect(page.locator('.rang-nakon')).toContainText('+47 XP');
    await expect(page.getByText('Sign in to back them up.', { exact: true })).toBeVisible();
    await page.goto('/napredak');
    await expect(page.getByRole('tab', { name: 'Strength' })).toBeVisible();
    await expect(zakljucano).toHaveCount(0);
    await page.goto('/profil');
    await expect(page.locator('.znacke-mreza li')).toHaveCount(4);
  });

  await test.step('after two: the next one opens the league', async () => {
    await odradjen(page, 3, 62.5);
    await page.goto('/liga');
    await expect(zakljucano).toContainText('1 more workout to the league');
    await page.goto('/');
    await expect(page.locator('.nagrade')).toContainText('The league opens');
  });

  await test.step('the third one opens it, once', async () => {
    await klupa(page);
    await upisi(page, { kg: '65', rep: '8' });
    await ocijeni(page);
    await page.getByRole('button', { name: 'Finish', exact: true }).click();
    await page.getByRole('button', { name: 'Finish and see points' }).click();
    await expect(page.getByText('The league is open')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Mouse' })).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.locator('.rang-nakon')).toContainText(/\d+ XP to Mouse 2 of 3/);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Workout done' })).toBeVisible();
    await page.goto('/liga');
    await expect(page.locator('.liga-hero')).toContainText('League 1 of 8');
    // Strength for bodyweight is for the standings, so it comes with signing in.
    await expect(page.getByRole('tab')).toHaveCount(0);
  });

  await test.step('a league once seen stays open, whatever is deleted', async () => {
    await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
      const tx = db.transaction(['treninzi', 'serije'], 'readwrite');
      tx.objectStore('treninzi').clear(); tx.objectStore('serije').clear();
      await new Promise((r) => { tx.oncomplete = r; }); db.close();
    });
    await page.goto('/liga');
    await expect(page.locator('.liga-hero')).toContainText('League 1 of 8');
  });
});

test('a friend\'s invite opens the league before the first workout', async ({ page }) => {
  await bezCitata(page);
  await prvaPitanja(page);
  await page.goto('/liga');
  await page.getByRole('button', { name: 'A friend invited you?' }).click();
  const prozor = page.getByRole('dialog', { name: 'Join a friend\'s league' });
  await prozor.getByLabel('The link they sent you').fill('https://musculus-psi.vercel.app/pridruzi/FRND23');
  await prozor.getByRole('button', { name: 'Open the league' }).click();
  await expect(prozor.getByRole('alert')).toContainText('isn\'t a whole invite link');
  await prozor.getByLabel('The link they sent you').fill('Join my league "Gym bros" on Musculus https://musculus-psi.vercel.app/pridruzi/frnd2345');
  await prozor.getByRole('button', { name: 'Open the league' }).click();
  await expect(page.getByRole('heading', { name: 'You\'re invited to a league' })).toBeVisible();
  await expect(page.locator('.liga-hero')).toContainText('League 1 of 8');
  await page.goto('/');
  await expect(page.getByText('You\'re invited to a league')).toBeVisible();
  // The invite taken off (joined or said no to): the league stays.
  await page.evaluate(() => localStorage.removeItem('musculus-pozivnica'));
  await page.goto('/liga');
  await expect(page.locator('.liga-hero')).toBeVisible();
});
