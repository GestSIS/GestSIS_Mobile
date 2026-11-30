.PHONY: help build-image build-android

help:
	@echo "GestSIS Mobile - Commandes disponibles:"
	@echo "  make build-image   - Construire l'image Docker de build Android"
	@echo "  make build-android - Construire et signer l'AAB release (construit l'image avant)"

build-image:
	docker build -t mobile-build ./android

build-android: build-image
	docker run --rm -it -v /app/node_modules -v $(CURDIR):/app -v gradle-cache:/root/.gradle -v pnpm-store:/pnpm-store mobile-build
