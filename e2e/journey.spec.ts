import { expect, test, type Page } from "@playwright/test";

const stamp = Date.now();
const user = { name: "Ada Lovelace", email: `ada.${stamp}@example.com`, password: "Passw0rd!x" };

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
}

test("realistic user journey: register → workspace → project → tasks → kanban → comment → dashboard → logout", async ({ page }) => {
  // 1. Register
  await page.goto("/register");
  await page.getByLabel("Full name").fill(user.name);
  await page.getByLabel("Work email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Create your first workspace" })).toBeVisible();

  // 2. Log out, then log in again
  await page.goto("/settings");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await signIn(page);
  await expect(page.getByRole("heading", { name: "Create your first workspace" })).toBeVisible();

  // 3. Create a workspace
  await page.getByRole("button", { name: "Create workspace" }).first().click();
  await page.getByLabel("Workspace name").fill("Acme Product Team");
  await page.getByRole("dialog").getByRole("button", { name: "Create workspace" }).click();
  await expect(page.getByRole("heading", { name: /Welcome back, Ada/ })).toBeVisible();

  // 4. Create a project
  await page.getByRole("link", { name: "Projects" }).first().click();
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Project name").fill("Website relaunch");
  await page.getByRole("dialog").getByRole("button", { name: "Create project" }).click();
  await page.getByRole("link", { name: /Website relaunch/ }).click();
  await expect(page.getByRole("heading", { name: /Website relaunch/ })).toBeVisible();

  // 5. Create tasks (one assigned to Ada at creation time, one assigned later)
  const createTask = async (title: string, assignee?: string) => {
    await page.getByRole("button", { name: "New task" }).click();
    await page.getByLabel("Title").fill(title);
    if (assignee) await page.getByLabel("Assignee").selectOption({ label: assignee });
    await page.getByRole("dialog").getByRole("button", { name: "Create task" }).click();
    await expect(page.getByRole("link", { name: title })).toBeVisible();
  };
  await createTask("Design homepage");
  await createTask("Write copy");
  await createTask("Set up analytics", user.name);

  // 6. Assign a task from its detail page
  await page.getByRole("link", { name: "Write copy" }).click();
  await page.getByLabel("Assignee").selectOption({ label: user.name });
  await expect(page.getByText("Task assigned")).toBeVisible();

  // 7. Move tasks across the Kanban board (drag-and-drop), and verify persistence
  await page.getByRole("link", { name: "Website relaunch" }).click();
  await page.getByRole("link", { name: "Board", exact: true }).click();
  const card = page.getByTestId("task-card-" + (await cardId(page, "Design homepage")));
  const target = page.getByTestId("column-IN_PROGRESS");
  const from = (await card.boundingBox())!;
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 20, from.y + 40, { steps: 5 });
  await page.mouse.move(to.x + to.width / 2, to.y + 120, { steps: 20 });
  await page.mouse.up();
  await expect(target.getByText("Design homepage")).toBeVisible();

  // Menu-based move to Done (keyboard/mouse alternative)
  await page.getByRole("button", { name: "Actions for Write copy" }).click();
  await page.getByRole("menuitem", { name: "Done" }).click();
  await expect(page.getByTestId("column-DONE").getByText("Write copy")).toBeVisible();

  await page.reload();
  await expect(page.getByTestId("column-IN_PROGRESS").getByText("Design homepage")).toBeVisible();
  await expect(page.getByTestId("column-DONE").getByText("Write copy")).toBeVisible();
  await expect(page.getByTestId("column-TODO").getByText("Set up analytics")).toBeVisible();

  // 8. Comment on a task
  await page.getByRole("link", { name: "Set up analytics" }).click();
  await page.getByLabel("Add a comment").fill("Let's use a privacy-friendly tool.");
  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(page.getByTestId("comment").getByText("Let's use a privacy-friendly tool.")).toBeVisible();

  // 9. Dashboard reflects real data
  await page.getByRole("link", { name: "Dashboard" }).first().click();
  const stat = (label: string) => page.getByText(label, { exact: true }).locator("..");
  await expect(stat("Total projects")).toContainText("1");
  await expect(stat("Total tasks")).toContainText("3");
  await expect(stat("Assigned to me (open)")).toContainText("1"); // Set up analytics (Write copy is Done)
  await expect(page.getByText(/commented on “Set up analytics”/)).toBeVisible();
  await expect(page.getByRole("img", { name: /1 Done/ })).toBeVisible();

  // 10. Log out; protected pages are no longer reachable
  await signOut(page);
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
});

async function cardId(page: Page, title: string) {
  const li = page.locator("li[data-testid^='task-card-']", { hasText: title });
  return (await li.getAttribute("data-testid"))!.replace("task-card-", "");
}
