import { Anchor, AppShell, Burger, Container, Drawer, Flex, Group, Text } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { Link, NavLink, Outlet } from "react-router";
import { ownerLinks } from "../navigation";

function OwnerNav({
  vertical = false,
  onNavigate,
}: {
  vertical?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Владельцу">
      <Flex
        component="ul"
        direction={vertical ? "column" : "row"}
        align={vertical ? "flex-start" : "center"}
        gap="md"
        style={{ listStyle: "none", margin: 0, padding: 0 }}
      >
        <Text component="li" size="sm" c="gray.7">
          Владельцу:
        </Text>
        {ownerLinks.map((link) => (
          <li key={link.to}>
            <Anchor component={NavLink} to={link.to} onClick={onNavigate}>
              {link.label}
            </Anchor>
          </li>
        ))}
      </Flex>
    </nav>
  );
}

export function AppLayout() {
  const [menuOpened, menu] = useDisclosure(false);

  return (
    <AppShell header={{ height: 64 }} padding={0}>
      <AppShell.Header>
        <Container size="lg" h="100%">
          <Group h="100%" justify="space-between" wrap="nowrap">
            <Anchor component={Link} to="/" fw={700} size="lg" underline="never">
              Календарь звонков
            </Anchor>
            <Group visibleFrom="sm">
              <OwnerNav />
            </Group>
            <Burger
              hiddenFrom="sm"
              opened={menuOpened}
              onClick={menu.toggle}
              aria-label={menuOpened ? "Закрыть меню" : "Открыть меню"}
              aria-expanded={menuOpened}
            />
          </Group>
        </Container>
      </AppShell.Header>

      <Drawer
        opened={menuOpened}
        onClose={menu.close}
        title="Меню"
        position="right"
        size="xs"
        hiddenFrom="sm"
        closeButtonProps={{ "aria-label": "Закрыть меню" }}
      >
        <OwnerNav vertical onNavigate={menu.close} />
      </Drawer>

      <AppShell.Main>
        <Container size="lg" py="xl">
          <Outlet />
        </Container>
      </AppShell.Main>
    </AppShell>
  );
}
