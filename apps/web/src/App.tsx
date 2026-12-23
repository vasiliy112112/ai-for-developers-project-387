import { MantineProvider } from "@mantine/core";
import { BrowserRouter } from "react-router";
import { AppRoutes } from "./AppRoutes";
import { theme } from "./theme";

export function App() {
  return (
    <MantineProvider theme={theme}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </MantineProvider>
  );
}
