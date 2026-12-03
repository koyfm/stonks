{
  description = "Self hosted prediction market";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";
  };

  outputs =
    {
      self,
      nixpkgs,
      flake-utils,
    }:
    flake-utils.lib.eachDefaultSystem (
      system:
      let
        pkgs = import nixpkgs { inherit system; };

        src = pkgs.nix-gitignore.gitignoreSource [ ] ./.;

        stonks = pkgs.buildNpmPackage {
          pname = "stonks";
          version = (builtins.fromJSON (builtins.readFile ./package.json)).version;
          inherit src;

          npmDeps = pkgs.importNpmLock { npmRoot = ./.; };
          npmConfigHook = pkgs.importNpmLock.npmConfigHook;

          nativeBuildInputs = with pkgs; [
            makeWrapper
            python3
            gcc
          ];

          installPhase = ''
            runHook preInstall

            mkdir -p $out/share/stonks
            npm prune --omit=dev --no-audit --no-fund
            cp -r build $out/share/stonks/build
            cp -r node_modules $out/share/stonks/node_modules
            cp package.json $out/share/stonks/package.json
            cp -r drizzle $out/share/stonks/drizzle

            makeWrapper ${pkgs.nodejs}/bin/node $out/bin/stonks \
              --add-flags "$out/share/stonks/build" \
              --chdir "$out/share/stonks" \
              --set NODE_ENV production \
              --set-default BODY_SIZE_LIMIT 100M

            runHook postInstall
          '';

          meta = {
            description = "Self hosted prediction market";
            license = pkgs.lib.licenses.mit;
            mainProgram = "stonks";
            platforms = pkgs.lib.platforms.unix;
          };
        };
      in
      {
        packages.default = stonks;
        apps.default = {
          type = "app";
          program = "${stonks}/bin/stonks";
          meta = stonks.meta;
        };
        devShells.default = pkgs.mkShell {
          packages = with pkgs; [
            nodejs
            sqlite
          ];
          PLAYWRIGHT_BROWSERS_PATH = pkgs.playwright-driver.browsers;
          PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS = "true";
        };
      }
    );
}
