import { MantineProvider } from "@mantine/core";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { AppRoutes } from "../src/AppRoutes";
import { theme } from "../src/theme";

export function renderApp(initialPath = "/") {
  const user = userEvent.setup();
  const view = render(
    <MantineProvider theme={theme} env="test">
      <MemoryRouter initialEntries={[initialPath]}>
        <AppRoutes />
      </MemoryRouter>
    </MantineProvider>,
  );

  return { user, ...view };
}
