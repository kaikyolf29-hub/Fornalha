//! Compila a correção de contato do Kimodo MotionCorrection (NVIDIA, Apache-2.0; C++ com Eigen, MPL2) para
//! dentro do núcleo. Roda no processador de qualquer PC (x86-64 com SSE4.1), sem Python e sem placa.

fn main() {
    let raiz = std::path::Path::new("kimodo");
    let fontes = [
        "src/cpp/Math/Matrix.cpp",
        "src/cpp/Math/Quaternion.cpp",
        "src/cpp/Math/Transform.cpp",
        "src/cpp/Math/Types.cpp",
        "src/cpp/Math/Vector.cpp",
        "src/cpp/AnimProcessing/InverseKinematics.cpp",
        "src/cpp/AnimProcessing/TrajectoryCorrector.cpp",
        "src/cpp/AnimProcessing/Utility.cpp",
        "fornalha_kimodo.cpp",
    ];
    let mut b = cc::Build::new();
    b.cpp(true)
        .std("c++17")
        .include(raiz.join("src/cpp"))
        .include(raiz.join("eigen"))
        .define("EIGEN_MPL2_ONLY", None)
        .opt_level(2)
        .warnings(false);
    let alvo = std::env::var("CARGO_CFG_TARGET_ARCH").unwrap_or_default();
    if alvo == "x86_64" {
        if std::env::var("CARGO_CFG_TARGET_ENV").as_deref() == Ok("msvc") {
            // o MSVC liga o SSE2 no x64; o SSE4.1 do código da NVIDIA vem junto com o /arch:AVX, que não
            // usamos para não exigir AVX do processador: os intrínsecos SSE4.1 compilam sem ele.
            b.flag_if_supported("/EHsc");
        } else {
            b.flag("-msse4.1");
        }
    }
    for f in fontes {
        b.file(raiz.join(f));
    }
    b.compile("fornalha_kimodo");
    println!("cargo:rerun-if-changed=kimodo");
    println!("cargo:rerun-if-changed=build.rs");
}
